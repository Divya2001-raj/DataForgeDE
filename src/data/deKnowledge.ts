import { DeKnowledgeItem, Difficulty } from './types';

type Cat = DeKnowledgeItem['category'];

interface KnowSeed {
  category: Cat;
  difficulty: Difficulty;
  question: string;
  followUpTrap: string;
  keyAnswerPoints: string[];
  snippet?: string;
}

const RAW_ITEMS: KnowSeed[] = [
  // Snowflake (12) — DEK-001 to DEK-012
  {
    category: 'Snowflake',
    difficulty: 'Easy',
    question:
      'If your Snowflake compute bill doubles overnight even though storage barely moved, which layer of the 3-layer architecture is responsible and where do you look first?',
    followUpTrap: 'Does querying cached metadata in the Cloud Services layer cost warehouse credits?',
    keyAnswerPoints: [
      'Virtual Warehouses (Compute layer) bill independently from Storage; check `WAREHOUSE_METERING_HISTORY` and `QUERY_HISTORY` first for runaway queries, oversized warehouses, or missing `AUTO_SUSPEND`.',
      'Also inspect Cloud Services credits (billed when daily usage exceeds 10% of daily warehouse compute) and serverless features like Auto-Clustering or Snowpipe.',
      'Querying metadata cached in Cloud Services uses zero warehouse credits, keeping simple metadata/count checks free of compute spin-up.',
    ],
    snippet: 'ALTER WAREHOUSE wh SET AUTO_SUSPEND = 60 AUTO_RESUME = TRUE;',
  },
  {
    category: 'Snowflake',
    difficulty: 'Medium',
    question:
      'A query on a 500M-row table has a `WHERE` filter on `event_date`, yet Query Profile shows it scanning 95% of micro-partitions. Why is pruning failing, and how would you verify it?',
    followUpTrap: 'What happens to pruning if you wrap `event_date` in `DATE_TRUNC` or `CAST`?',
    keyAnswerPoints: [
      'Check `Partitions scanned` vs `Partitions total` in Query Profile and run `SYSTEM$CLUSTERING_INFORMATION` to see if `event_date` values overlap heavily across 50–500 MB micro-partitions.',
      'Common causes: data loaded out of order (backfills/updates shuffling dates across files), implicit type casts, or low-selectivity filter predicates.',
      'Wrapping `event_date` in `DATE_TRUNC` or `CAST` disables min/max metadata pruning on most expressions; rewrite filters as sargable range comparisons (`>=` and `<`).',
    ],
  },
  {
    category: 'Snowflake',
    difficulty: 'Medium',
    question:
      "We're spending too much on automatic reclustering. How do you decide whether a table genuinely needs a clustering key versus just changing how it's loaded or queried?",
    followUpTrap: 'Why is a high-cardinality `user_id` usually a bad first column in a clustering key?',
    keyAnswerPoints: [
      'Only enable clustering on multi-TB tables where slow selective queries justify ongoing serverless reclustering credits; for smaller tables or append-only logs, natural ingestion order is often free and sufficient.',
      'Compare `SYSTEM$CLUSTERING_INFORMATION` depth and `AUTOMATIC_CLUSTERING_HISTORY` cost against actual query latency savings before keeping a key.',
      'Leading with high-cardinality `user_id` forces Snowflake to rewrite nearly every micro-partition on every DML batch, blowing up reclustering spend; put coarse range columns (e.g., `event_date`) first.',
    ],
  },
  {
    category: 'Snowflake',
    difficulty: 'Easy',
    question:
      'Someone accidentally ran `DELETE` without a `WHERE` clause on a prod table 3 days ago, and another table was dropped 10 days ago. Which one can you self-recover, and how?',
    followUpTrap: 'Which table types do NOT have Fail-Safe?',
    keyAnswerPoints: [
      'The 3-day-old `DELETE` can be self-recovered via Time Travel (`AT(TIMESTAMP => ...)` or `CLONE ... BEFORE(STATEMENT => ...)`) if `DATA_RETENTION_TIME_IN_DAYS` is at least 3 (up to 90 days on Enterprise).',
      'The table dropped 10 days ago is only recoverable with `UNDROP TABLE` if retention is >= 10 days; on Standard (1-day Time Travel + 7-day Fail-Safe = 8 days total), it is past recovery.',
      'Transient and Temporary tables have zero Fail-Safe (and max 1-day Time Travel), making them ideal for staging tables that would otherwise bloat storage bills.',
    ],
  },
  {
    category: 'Snowflake',
    difficulty: 'Medium',
    question:
      'You zero-copy clone a 10 TB production table into dev and then update 20% of its rows. What happens to storage costs, and is prod affected?',
    followUpTrap: "What happens to the cloned table's storage billing if prod drops the original table?",
    keyAnswerPoints: [
      'At clone time, zero extra storage is billed because both tables point to the same immutable micro-partitions; prod is completely isolated and unaffected by dev writes.',
      'After updating 20% of rows, Snowflake uses copy-on-write to create new micro-partitions only for the changed partitions, so you pay incrementally for that ~20% divergence (plus Time Travel history on replaced partitions).',
      'If prod drops the original table, micro-partitions remain alive via reference counting and ownership of their storage billing transfers to the clone without breaking it.',
    ],
  },
  {
    category: 'Snowflake',
    difficulty: 'Medium',
    question:
      'A Task powered by a Snowflake Stream fails halfway through a `MERGE`. What happens to the Stream offset on the next retry, and how do you keep the pipeline idempotent?',
    followUpTrap: "What happens if a Stream sits unconsumed longer than the table's data retention window?",
    keyAnswerPoints: [
      'A Stream offset only advances when a DML transaction referencing the Stream commits successfully; if the `MERGE` fails and rolls back, the offset stays put and the next retry reads the same deltas.',
      'Keep the Task idempotent by wrapping multi-step DML in a single explicit transaction and using `MERGE` keyed on the business PK (deduplicating multiple updates per key via `QUALIFY ROW_NUMBER()`).',
      'If a Stream goes unconsumed past the source table retention window (`MAX_DATA_EXTENSION_TIME_IN_DAYS`), it becomes stale and requires recreating the Stream plus a reconciliation backfill.',
    ],
  },
  {
    category: 'Snowflake',
    difficulty: 'Easy',
    question:
      "A dashboard query ran in 2 seconds yesterday, but today it took 40 seconds even though the SQL didn't change. Why did the Result Cache miss?",
    followUpTrap: "What's the difference between the Result Cache and the local warehouse SSD cache?",
    keyAnswerPoints: [
      'The 24-hour Result Cache lives in Cloud Services and misses when underlying micro-partitions changed, the query text differed slightly, the role/masking policy changed, or the SQL used non-deterministic functions like `CURRENT_TIMESTAMP()`.',
      'A suspended warehouse also adds cold-scan penalty if the local disk cache was wiped during suspension.',
      'Result Cache returns exact precomputed rows for zero compute credits across users/warehouses, whereas local SSD cache stores raw column data inside one running warehouse to speed scans after a result miss.',
    ],
  },
  {
    category: 'Snowflake',
    difficulty: 'Hard',
    question:
      'Every Monday at 9 AM, 40 BI users hit the same dashboard and queries start queuing. Would you scale up (resize the warehouse) or scale out (multi-cluster), and why?',
    followUpTrap: 'When does scaling out NOT fix a queuing or slowness problem?',
    keyAnswerPoints: [
      'Scale out with a multi-cluster warehouse (`AUTO_SCALE`, `STANDARD` policy) because queuing is a concurrency bottleneck; isolate BI traffic from heavy ETL warehouses so jobs do not compete.',
      'Scale up (e.g., M to L/XL) only when individual queries are slow due to compute complexity or local/remote disk spilling—bigger warehouses do not automatically add more concurrent query slots.',
      'Scaling out will not fix a single slow query hitting spill, missing pruning, or a hot metadata lock on the same table.',
    ],
  },
  {
    category: 'Snowflake',
    difficulty: 'Medium',
    question:
      'You need a transformed table refreshed every 5 minutes from a base table with joins and aggregations. When would you pick Dynamic Tables over Materialized Views?',
    followUpTrap: "Why can't Materialized Views be used for multi-table joins in Snowflake?",
    keyAnswerPoints: [
      'Pick Dynamic Tables because they support multi-table joins, CTEs, window functions, and declarative `TARGET_LAG = 5 minutes` pipelines without manually chaining Streams and Tasks.',
      'Materialized Views fit single-table aggregations/filters where the optimizer transparently rewrites ad-hoc BI queries with synchronous-feeling freshness.',
      'MVs restrict joins to preserve automatic, low-latency maintenance and query rewrite guarantees; on Dynamic Tables, always verify incremental refresh mode so it does not silently fall back to expensive full refreshes.',
    ],
  },
  {
    category: 'Snowflake',
    difficulty: 'Easy',
    question:
      "You're ingesting 200 small JSON files per minute into Snowflake from S3. Why is Snowpipe a better fit than a scheduled `COPY INTO`, and what's the trade-off on cost?",
    followUpTrap: 'How do you prevent duplicate loads if the same file name is re-uploaded?',
    keyAnswerPoints: [
      'Snowpipe triggers serverless event-driven micro-batches as S3 notifications arrive, giving near-real-time freshness without keeping a dedicated user warehouse awake for tiny scheduled polls.',
      'The cost trade-off is per-file serverless overhead (plus small-file fragmentation): 200 tiny KB-sized JSON files/minute wastes credits compared to batching into 100–250 MB compressed files.',
      'Snowpipe tracks loaded file metadata for 14 days (`COPY INTO` for 64 days) to skip identical names/checksums, but re-uploaded files with new names require staging deduplication or `MERGE`.',
    ],
  },
  {
    category: 'Snowflake',
    difficulty: 'Hard',
    question:
      'An API service runs point lookups (`WHERE order_id = X`) on a 20 TB table. Clustering already failed to make it fast enough. Why is Search Optimization Service a better fit here?',
    followUpTrap: 'When does Search Optimization Service add unnecessary maintenance cost?',
    keyAnswerPoints: [
      'Clustering works best for range scans on low-to-medium cardinality ordered keys; high-cardinality equality/IN lookups (`order_id`) still touch too many overlapping partitions.',
      'Search Optimization Service (SOS) builds persistent background search access paths mapping values to micro-partitions so point lookups prune aggressively without changing table physical order.',
      'SOS adds unnecessary serverless storage and maintenance credits on small tables, columns with very low selectivity, or heavy write/update churn tables that rarely serve selective point queries.',
    ],
  },
  {
    category: 'Snowflake',
    difficulty: 'Medium',
    question:
      "Finance needs to see unmasked SSNs, support agents need last-4 digits only, and analysts shouldn't see them at all—all querying the same table. How do you design Dynamic Data Masking?",
    followUpTrap: "How do you handle a role hierarchy where a higher role shouldn't bypass masking?",
    keyAnswerPoints: [
      'Create one column-level masking policy (or tag-based masking policy) returning raw value for `FINANCE_ADMIN`, `RIGHT(val, 4)` masked string for `SUPPORT_AGENT`, and `NULL`/redacted otherwise.',
      'Attach it to the base column so all roles query the single table with zero duplicated PII copies, and keep policy ownership in a dedicated `SECURITY_ADMIN`/`GOVERNANCE` role separate from table owners.',
      'Use `IS_ROLE_IN_SESSION()` carefully (or check exact `CURRENT_ROLE()` vs functional grants) so inheriting a higher admin role does not accidentally expose unmasked PII unless explicitly authorized.',
    ],
  },

  // dbt (12) — DEK-013 to DEK-024
  {
    category: 'dbt',
    difficulty: 'Easy',
    question:
      'Your analyst team turned a heavy 5-join staging query into an ephemeral model referenced by 8 downstream marts, and your nightly dbt run time tripled. What went wrong and how do you fix the materializations?',
    followUpTrap: 'When does materializing a model as a `view` become worse than a `table` for BI dashboards?',
    keyAnswerPoints: [
      'Ephemeral models compile inline as CTEs into every downstream consumer, so the warehouse recomputed that expensive 5-join logic 8 separate times and hid it from easy SQL debugging.',
      'Switch shared, expensive intermediate models to `table` (or `incremental` if large and append/update-friendly) so the join runs once per build.',
      'Views avoid storage and rebuild time for thin transforms, but hurt BI dashboards when hundreds of users repeatedly re-execute heavy joins or aggregations on every page load.',
    ],
  },
  {
    category: 'dbt',
    difficulty: 'Medium',
    question:
      'Finance noticed your incremental `orders` mart is missing 3% of late-arriving payment updates committed yesterday with older `updated_at` timestamps. How do you patch the incremental filter without triggering a full rebuild?',
    followUpTrap: 'What happens if the warehouse query scans the entire target table during `MERGE` even with a 3-day lookback?',
    keyAnswerPoints: [
      'Replace strict `> max(updated_at)` with a bounded lookback window (e.g., `updated_at >= max(updated_at) - interval 3 days`) paired with `unique_key` merge so late commits are reprocessed safely.',
      'Backfill the already-missed window using a one-off variable override or targeted range run rather than a full refresh of historical years.',
      'Add a partition/cluster filter predicate on the target side (`incremental_predicates`) so the `MERGE` prunes micro-partitions instead of scanning the full target table.',
    ],
  },
  {
    category: 'dbt',
    difficulty: 'Medium',
    question:
      'A developer renamed a column and changed an amount from `INT` to `STRING` in a core gold mart, silently breaking three downstream Looker dashboards and an ML pipeline. How do you prevent this in dbt?',
    followUpTrap: 'How do you ship a breaking column rename cleanly when downstream teams need 2 weeks to migrate?',
    keyAnswerPoints: [
      'Enable dbt Model Contracts (`contract: { enforced: true }`) on public/gold models with explicit column names and data types so incompatible changes fail at build time in CI.',
      'Set `access: public` and define upstream dependencies cleanly so owners see breaking-change blast radius before merge.',
      'Use dbt Model Versions (`v1`, `v2` with a `deprecation_date`) so both schemas run side-by-side during the 2-week consumer migration window.',
    ],
  },
  {
    category: 'dbt',
    difficulty: 'Easy',
    question:
      'All four built-in dbt tests (`unique`, `not_null`, `accepted_values`, `relationships`) passed, yet an executive dashboard doubled revenue because a fact table had duplicate `(order_id, line_id)` rows. What testing gap did you miss?',
    followUpTrap: 'Why can a passing `relationships` test still produce silent revenue drops during inner joins?',
    keyAnswerPoints: [
      'Single-column `unique` only tests one column; composite-grain fact tables need `dbt_utils.unique_combination_of_columns` on the true table grain (`order_id`, `line_id`).',
      'Add a reconciliation test comparing fact totals against raw staging totals (or row-count anomaly checks) so join fan-outs fail before reaching BI.',
      'A `relationships` test warns/fails on orphan foreign keys, yet if configured as `warn` or if staging filters drop valid dimension rows before an `INNER JOIN`, revenue silently disappears.',
    ],
  },
  {
    category: 'dbt',
    difficulty: 'Medium',
    question:
      'Every PR in CI rebuilds all 600 dbt models, takes 45 minutes, and burns $80 in warehouse credits. How would you redesign CI with Slim CI?',
    followUpTrap: "Why can `state:modified+` miss a regression if your production `manifest.json` artifact isn't refreshed on every merge?",
    keyAnswerPoints: [
      'Switch CI to Slim CI using `--select state:modified+ --defer --state path/to/prod_artifacts`, building only modified models plus direct downstream dependents while deferring untouched upstream refs to prod.',
      'Automatically upload `manifest.json` after every successful `main` deployment so PR comparisons always anchor to current production state.',
      'If `manifest.json` is stale, unchanged models look modified (wasting credits) or genuinely modified models get skipped (missing breaking regressions); pair with `--favor-state` carefully.',
    ],
  },
  {
    category: 'dbt',
    difficulty: 'Easy',
    question:
      'A new hire hardcoded `prod_db.raw.orders` inside a staging model so it ran fast in their dev branch, and now lineage graphs and CI builds are broken. Why is that risky and how should it be written?',
    followUpTrap: 'When should you use `source()` instead of `ref()`?',
    keyAnswerPoints: [
      'Hardcoding database/schema names breaks dev/staging/prod isolation, prevents CI deferment, and disconnects the model from the DAG so downstream execution order fails.',
      'Use `{{ source("raw", "orders") }}` for external raw tables ingested outside dbt (enabling freshness checks) and `{{ ref("stg_orders") }}` for every dbt-managed model.',
      'Keeping `source()` strictly in staging models limits blast radius if an upstream ingestion table gets renamed or replaced.',
    ],
  },
  {
    category: 'dbt',
    difficulty: 'Medium',
    question:
      'Customer Support asks what a merchant’s subscription tier was 4 months ago before an upgrade, and whether deleted accounts were active then. How do you model this with dbt Snapshots?',
    followUpTrap: 'Why does the `timestamp` strategy silently miss changes if the source table forgets to bump `updated_at` on a column update?',
    keyAnswerPoints: [
      'Use a dbt Snapshot (SCD Type 2) to record `dbt_valid_from` and `dbt_valid_to` intervals so historical point-in-time joins return the exact tier active on any past date.',
      'Set `invalidate_hard_deletes: true` so rows physically deleted from the source OLTP table get closed out with a `dbt_valid_to` timestamp instead of staying active forever.',
      'If the source app omits bumping `updated_at` on certain updates, `timestamp` misses the change; use `check_cols` on critical tracked columns (at slightly higher scan cost).',
    ],
  },
  {
    category: 'dbt',
    difficulty: 'Hard',
    question:
      'Your daily incremental rebuild on a 4 TB partitioned event table takes 25 minutes using `merge`, even though only yesterday’s partition changed. How would you choose between `merge`, `delete+insert`, and `insert_overwrite`?',
    followUpTrap: 'What breaks if you accidentally switch to `insert_overwrite` on a table where late updates touch rows across 30 random past dates?',
    keyAnswerPoints: [
      'Use `insert_overwrite` (on BigQuery/Databricks/Iceberg) when updates are strictly localized to recent date partitions—swapping entire partitions atomically skips expensive key-level `MERGE` matching.',
      'Use `delete+insert` or partition-pruned `merge` (with explicit `incremental_predicates`) when updates touch sparse keys across multiple partitions.',
      'Switching to `insert_overwrite` with scattered late arrivals either drops old updates (if only overwriting today) or rewrites 30 full partitions daily (destroying cost savings).',
    ],
  },
  {
    category: 'dbt',
    difficulty: 'Easy',
    question:
      'Your 8 AM executive dashboard showed stale yesterday data with zero alerts—even though `dbt source freshness` passed green. What likely happened?',
    followUpTrap: 'Why is checking `max(event_time)` instead of `max(_loaded_at)` dangerous for source freshness alerts?',
    keyAnswerPoints: [
      'Check `warn_after` / `error_after` thresholds, ensure the freshness job actually runs *before* the BI refresh window, and verify `loaded_at_field` points to the ingestion timestamp (`_etl_loaded_at`).',
      'If a batch silently wrote zero new rows because of an upstream API outage, freshness still needs to alert when lag exceeds SLA—verify alert routing is wired to Slack/PagerDuty.',
      'Using business `event_time` can trigger false alarms during quiet weekends or mask stuck pipelines when late-backfilled historical events inflate max timestamps.',
    ],
  },
  {
    category: 'dbt',
    difficulty: 'Medium',
    question:
      'Your dbt repo has 200 mart models each joining raw Stripe and Shopify tables directly, and one field-type change upstream breaks 40 dashboards at once. How do you restructure the layers?',
    followUpTrap: 'What belongs in an `intermediate` model versus a `staging` model?',
    keyAnswerPoints: [
      'Adopt the `staging -> intermediate -> marts` convention: 1:1 cleaned/renamed views per raw source in staging, shared reusable joins/business logic in intermediate, and consumer-ready star schemas in marts.',
      'Forbid marts from calling `source()` directly—enforce via SQLFluff or `dbt_project_evaluator` so an upstream schema change requires editing only one staging file.',
      'Keep staging lightweight (rename, cast, dedupe one source) and reserve intermediate for multi-source joins or complex domain entities that would otherwise be duplicated across marts.',
    ],
  },
  {
    category: 'dbt',
    difficulty: 'Medium',
    question:
      'Three regional teams keep copy-pasting slightly different currency-conversion and surrogate-key SQL logic across 50 models, leading to mismatched KPIs. How do you standardize this in dbt?',
    followUpTrap: 'At what point does clever Jinja macro code hurt maintainability more than plain SQL?',
    keyAnswerPoints: [
      'Extract repetitive deterministic expressions (currency conversion, safe division, standardized hashing via `generate_surrogate_key`) into versioned Jinja macros under `/macros`.',
      'Document macro arguments in YAML and add unit tests so every regional mart computes identical edge cases (e.g., NULL FX rates, zero denominators).',
      'Avoid deeply nested loops and dynamic business rules inside Jinja—if an analyst cannot read the compiled SQL in `target/compiled/` in 30 seconds, move that logic into a normal SQL table.',
    ],
  },
  {
    category: 'dbt',
    difficulty: 'Hard',
    question:
      'An engineer accidentally ran `dbt run --full-refresh` on a 5-year, 30 TB incremental fact table in prod, wiping historical partitions and spiking compute cost. How do you safeguard prod against that?',
    followUpTrap: 'If a model has `full_refresh: false`, how do you legitimately rebuild it after an unavoidable column type change?',
    keyAnswerPoints: [
      'Set `+full_refresh: false` explicitly in the config block of irreplaceable multi-TB incremental facts and snapshot-style histories.',
      'Restrict prod execution strictly to CI/CD service accounts (never developer laptops) and require PR review + automated budget guards for any schema-breaking migration.',
      'When a rebuild is genuinely required, run a controlled blue/green clone (`CREATE TABLE v2`), backfill incrementally in date chunks with throttled compute, validate counts/sums, and atomically swap.',
    ],
  },

  // Airflow (11) — DEK-025 to DEK-035
  {
    category: 'Airflow',
    difficulty: 'Easy',
    question:
      'Your daily DAG scheduled for `0 6 * * *` ran on Jan 2 at 6:00 AM, yet its SQL filter `WHERE dt = "{{ ds }}"` processed Jan 1 data. On-call thinks the clock is broken—what do you tell them?',
    followUpTrap: 'Why does using `datetime.now()` inside a task break historical backfills?',
    keyAnswerPoints: [
      'Airflow triggers a DAG run *after* its data interval completes; `ds` (`data_interval_start`) represents Jan 1 because the Jan 2 run is responsible for the finished Jan 1 window.',
      'This convention guarantees deterministic, repeatable backfills—running a missed interval weeks later still processes the exact target day.',
      'Using `datetime.now()` silently loads *today’s* data into every historical backfill partition, corrupting prior dates and destroying idempotency.',
    ],
  },
  {
    category: 'Airflow',
    difficulty: 'Medium',
    question:
      'After deploying 3 new DAG files, Airflow UI shows "Scheduler heartbeat lagged" and every DAG takes 2 minutes to start. What likely snuck into those DAG files?',
    followUpTrap: 'Why doesn’t moving a heavy API call into a default arg fix scheduler parsing lag?',
    keyAnswerPoints: [
      'The scheduler continuously re-parses every DAG file every few seconds; top-level database queries, HTTP calls, `pandas`/`torch` imports, or Airflow Variable lookups stall the parser loop and spike CPU.',
      'Move all DB connections, API calls, Variable fetches, and heavy library imports strictly inside task callables (`execute()` / `@task`) so parse time stays under milliseconds.',
      'Default args and DAG-level expressions are still evaluated at parse time during every scheduler cycle—keep them static literals or Jinja templates resolved at runtime.',
    ],
  },
  {
    category: 'Airflow',
    difficulty: 'Medium',
    question:
      'Your 30-worker Airflow cluster is constantly maxed out even though most tasks are just waiting 40 minutes for Snowflake, BigQuery, or S3 files to finish. How do you free up those workers without adding hardware?',
    followUpTrap: 'What happens if you use a traditional sensor in `poke` mode vs `reschedule` mode vs a Deferrable Operator?',
    keyAnswerPoints: [
      'Switch waiting tasks and sensors to Deferrable Operators (`deferrable=True`), which hand polling off to the lightweight async `triggerer` process and immediately release the worker slot.',
      'Compare modes: `poke` holds a worker slot 100% of the time; `reschedule` frees the slot between checks but incurs task re-queue overhead; Deferrable uses asyncio so one triggerer holds thousands of waits.',
      'Ensure the Airflow `triggerer` component is deployed with HA monitoring so async wakes never stall silently.',
    ],
  },
  {
    category: 'Airflow',
    difficulty: 'Easy',
    question:
      'A pipeline passed a 50 MB Pandas DataFrame between two tasks via XCom, and now the Airflow metadata Postgres DB is bloating and slowing the scheduler. How do you fix this pattern?',
    followUpTrap: 'Is storing secrets or PII inside XCom safe even for tiny payloads?',
    keyAnswerPoints: [
      'XCom lives in Airflow’s metadata database and is designed strictly for tiny control metadata (S3/GCS URIs, row counts, partition dates, batch IDs).',
      'Write the DataFrame to object storage (Parquet on S3/GCS/ADLS) and pass only the URI string via XCom—or adopt a custom XCom backend backed by object storage.',
      'Never pass secrets or raw PII in XCom; values are visible in the Airflow UI/metadata DB in plaintext unless masked and encrypted.',
    ],
  },
  {
    category: 'Airflow',
    difficulty: 'Medium',
    question:
      'Every morning an upstream API returns anywhere from 5 to 250 tenant IDs that need parallel ingestion, and static Python `for` loops freeze the DAG graph at parse time. How do you handle variable fan-out cleanly?',
    followUpTrap: 'What happens to your executor queue if an upstream API glitch suddenly returns 50,000 tenant IDs?',
    keyAnswerPoints: [
      'Use Dynamic Task Mapping (`.expand()`) so Airflow generates mapped task instances at runtime directly from the upstream discovery task’s output without hardcoding parse-time loops.',
      'Pair with `max_active_tis_per_dag` and Pools so bursts do not overwhelm downstream APIs or database connection limits.',
      'Always add an explicit safety cap / chunking step (e.g., max 500 mapped tasks, batching IDs inside each task) so a bad API response cannot explode scheduler metadata and starve other DAGs.',
    ],
  },
  {
    category: 'Airflow',
    difficulty: 'Easy',
    question:
      'You deployed a new reporting DAG with `start_date=2025-01-01` and forgot to configure `catchup`, and within seconds 700 historical runs flooded production workers. How do you prevent that and control serial order?',
    followUpTrap: 'What risk does `depends_on_past=True` create when a single morning run fails during your vacation?',
    keyAnswerPoints: [
      'Set `catchup=False` by default on operational DAGs (and set global default `catchup_by_default = False`) so deploys only schedule the current interval; backfill explicitly via CLI when intended.',
      'Use `depends_on_past=True` (or `wait_for_downstream`) only when task N genuinely requires day D-1 state before processing day D.',
      'With `depends_on_past=True`, one failed task blocks *every* subsequent daily run until someone clears or marks it successful, risking multi-day SLA pile-ups.',
    ],
  },
  {
    category: 'Airflow',
    difficulty: 'Hard',
    question:
      'Half your DAGs run 3-second SQL checks, while 3 ML tasks need GPUs and conflicting Python packages. Would you run CeleryExecutor, KubernetesExecutor, or a hybrid setup?',
    followUpTrap: 'Why does running 500 tiny 2-second tasks on `KubernetesExecutor` often hurt end-to-end DAG latency?',
    keyAnswerPoints: [
      'CeleryExecutor uses warm persistent workers for fast low-latency execution of lightweight SQL/API tasks; KubernetesExecutor gives clean pod-level isolation, custom images, and GPU/memory requests per heavy task.',
      'A hybrid `CeleryKubernetesExecutor` routes fast common tasks to warm Celery queues and heavy/isolated tasks (`queue="kubernetes"`) to dedicated pods.',
      'Pure K8sExecutor adds 10–30 seconds of pod scheduling and image-pull overhead per tiny task, multiplying total DAG runtime across fan-out chains.',
    ],
  },
  {
    category: 'Airflow',
    difficulty: 'Medium',
    question:
      'Twenty parallel Airflow backfill runs simultaneously hit a production Postgres read replica and knocked out customer-facing reporting. What Airflow controls stop that across multiple DAGs?',
    followUpTrap: 'Why isn’t `max_active_tasks` on a single DAG enough to protect a shared database?',
    keyAnswerPoints: [
      'Configure an Airflow Pool (e.g., `oltp_replica_pool` with 4 slots) and assign every task querying that DB to the pool, capping total concurrent connections globally across *all* DAGs.',
      'Use `priority_weight` so revenue-critical morning SLA DAGs jump ahead of low-priority historical backfills contending for those same pool slots.',
      '`max_active_tasks` only limits concurrency inside one DAG; 10 different DAGs each capped at 3 still fire 30 concurrent queries at the replica.',
    ],
  },
  {
    category: 'Airflow',
    difficulty: 'Easy',
    question:
      'You wired a Slack alert and temp-table cleanup task downstream of your ETL pipeline, yet neither ever fires when the ETL fails. Which setting broke your observability?',
    followUpTrap: 'Difference between `one_failed` and `all_done` when only 1 of 4 parallel branches fails?',
    keyAnswerPoints: [
      'Airflow’s default `trigger_rule` is `all_success`, so any upstream failure causes downstream alert and cleanup tasks to be skipped.',
      'Set `trigger_rule="all_done"` for cleanup/teardown tasks (runs whether upstream succeeded or failed) and `trigger_rule="one_failed"` for fast failure alerts.',
      '`one_failed` fires immediately as soon as *any* parent fails without waiting for sibling branches to finish; `all_done` waits until all parents reach a terminal state.',
    ],
  },
  {
    category: 'Airflow',
    difficulty: 'Medium',
    question:
      'A legacy Airflow 1.x DAG uses SubDAGs to group 15 ETL steps and randomly deadlocks worker slots during peak load. How do you modernize it?',
    followUpTrap: 'Do `TaskGroups` enforce their own separate pool/execution engine or share the parent DAG’s scheduler?',
    keyAnswerPoints: [
      'Replace every deprecated SubDAG with `TaskGroup` (from `airflow.utils.task_group`), keeping the clean collapsible UI hierarchy without spawning nested DAG runs.',
      'SubDAGs occupied a parent worker slot while waiting on child tasks, causing classic slot-starvation deadlocks under load.',
      '`TaskGroup` is purely a UI/logical grouping inside the same DAG—tasks run directly on the parent DAG’s scheduler/executor with zero wrapper overhead.',
    ],
  },
  {
    category: 'Airflow',
    difficulty: 'Hard',
    question:
      'Your hourly load task timed out after writing 40% of its rows, Airflow retried it, and now prod has duplicated transactions. How do you make Airflow retries 100% idempotent?',
    followUpTrap: 'Why does deleting today’s partition *before* running a failing transform leave dashboards blank?',
    keyAnswerPoints: [
      'Parameterize every task strictly with `data_interval_start` / `data_interval_end`, never blind `INSERT APPEND` or wall-clock timestamps.',
      'Write output to an isolated staging table/path first, run data-quality assertions, then atomically swap/overwrite or `MERGE` the target partition so retry #2 produces identical state.',
      'Deleting target data before the new build succeeds leaves dashboards empty or half-loaded if the transform crashes midway; always stage-validate-swap atomically.',
    ],
  },

  // Databricks (11) — DEK-036 to DEK-046
  {
    category: 'Databricks',
    difficulty: 'Easy',
    question:
      'A Spark job crashed halfway through writing a table on S3, and an engineer manually deleted a few "corrupt" Parquet files inside the bucket folder—now Delta queries throw `FileNotFoundException`. Why?',
    followUpTrap: 'How do readers avoid seeing half-written files during a concurrent Delta `MERGE`?',
    keyAnswerPoints: [
      'Delta Lake tracks the exact authoritative file list inside the `_delta_log` JSON/Parquet transaction log; deleting files directly behind its back breaks snapshot consistency.',
      'Only remove obsolete files via `VACUUM` (never raw `aws s3 rm`), and recover accidental log mismatches via `FSCK REPAIR TABLE` only after verifying data integrity.',
      'Readers take a snapshot from the latest committed log version, so in-flight uncommitted Parquet files remain invisible until the atomic log commit completes.',
    ],
  },
  {
    category: 'Databricks',
    difficulty: 'Medium',
    question:
      'A streaming Delta table receives 1,000 tiny writes an hour and queries slowed from 3s to 90s; someone wants to run `VACUUM RETAIN 0 HOURS` right after `OPTIMIZE` to save S3 costs. Stop them—why?',
    followUpTrap: 'What breaks for active Spark readers if `VACUUM` deletes files younger than the longest running query?',
    keyAnswerPoints: [
      '`OPTIMIZE` compacts tiny files into ~1 GB optimal Parquet files (fixing read latency), while `VACUUM` only deletes unreferenced old files past the retention period (default 7 days).',
      'Setting `RETAIN 0 HOURS` destroys Delta time travel and actively deletes Parquet files that concurrent readers or streaming jobs are still reading, causing hard job crashes.',
      'Keep default 7-day retention (or longer than your max rollback/reader SLA) and disable the safety check only for isolated one-off cleanup with zero concurrent readers.',
    ],
  },
  {
    category: 'Databricks',
    difficulty: 'Medium',
    question:
      'Your team partitioned a Delta table by `event_date` and `country`, creating 40,000 tiny files in small countries and painful manual weekly `Z-ORDER` jobs. How does Liquid Clustering solve this?',
    followUpTrap: 'Why should you NOT combine rigid `partitionBy` directories with Liquid Clustering?',
    keyAnswerPoints: [
      'Liquid Clustering (`CLUSTER BY`) replaces static Hive folders and full-rewrite `Z-ORDER` with incremental, skew-resistant clustering managed via `OPTIMIZE` without creating tiny country folders.',
      'You can evolve clustering keys later via `ALTER TABLE ... CLUSTER BY` without rewriting historical terabytes of data.',
      'Mixing `partitionBy` with Liquid Clustering is unsupported/counterproductive because rigid folder splits trap small files inside sparse partitions and block flexible cross-partition layout optimization.',
    ],
  },
  {
    category: 'Databricks',
    difficulty: 'Easy',
    question:
      'Your company has 4 separate Databricks workspaces (Dev, Prod, ML, BI) each managing separate Hive metastores, duplicated grants, and zero lineage. How does Unity Catalog fix this?',
    followUpTrap: 'What happens if you revoke a user’s access on a Unity Catalog view vs granting them underlying table access?',
    keyAnswerPoints: [
      'Unity Catalog centralizes governance across all workspaces using a 3-level namespace (`catalog.schema.table`), unifying tables, volumes, ML models, audit logs, and column-level lineage.',
      'Admins manage RBAC once at the metastore level (via SCIM groups) instead of duplicating cluster-scoped IAM roles per workspace.',
      'Users granted `SELECT` on a UC view/dynamic view can query curated/masked output *without* needing direct read access on the underlying raw PII table.',
    ],
  },
  {
    category: 'Databricks',
    difficulty: 'Medium',
    question:
      'Enabling Photon doubled your DBU/hour rate on a nightly PySpark job, yet your manager insists it saves money. How do you verify whether Photon actually lowers total cost?',
    followUpTrap: 'Why can a single row-by-row Python UDF wipe out almost all Photon speedup?',
    keyAnswerPoints: [
      'Photon executes SQL/DataFrame scans, filters, and joins in a vectorized C++ engine, often cutting runtime by 2–5x so total job cost (`DBU/hr * hours + cloud VM cost`) drops even at higher DBU rate.',
      'Always benchmark *total job dollar cost* and wall-clock SLA—never compare DBU/hour rates alone.',
      'Standard Python UDFs force data serialization out of C++ back into Python worker processes row by row, neutralizing Photon gains; rewrite using built-in Spark SQL expressions or SQL/Pandas UDFs.',
    ],
  },
  {
    category: 'Databricks',
    difficulty: 'Easy',
    question:
      'Your monthly Databricks bill jumped 2.5x because Airflow triggers nightly production notebooks on a shared All-Purpose cluster that stays running for analysts. How do you fix it?',
    followUpTrap: 'Why can running 10 concurrent production ETL jobs on one giant All-Purpose cluster cause noisy-neighbor failures?',
    keyAnswerPoints: [
      'Move all scheduled production pipelines to ephemeral **Job Clusters**, which carry much lower DBU pricing per hour and auto-terminate the second each job finishes.',
      'Reserve All-Purpose clusters strictly for interactive dev/exploration with aggressive auto-termination (e.g., 15–30 min idle).',
      'Shared clusters suffer library conflicts, driver OOMs, and resource starvation from concurrent jobs—isolated Job Clusters make failures deterministic and cost attribution exact.',
    ],
  },
  {
    category: 'Databricks',
    difficulty: 'Medium',
    question:
      'An S3 landing prefix holds 5 million small JSON files growing by 20,000 files/hour, and standard `spark.readStream` spends 12 minutes just listing directories every micro-batch. How do you switch?',
    followUpTrap: 'When does Auto Loader’s schema inference need `cloudFiles.schemaLocation` configured?',
    keyAnswerPoints: [
      'Use Databricks Auto Loader (`format("cloudFiles")`) in file-notification mode (SQS/EventBridge or Pub/Sub/Event Grid) so new files push incrementally without repeated S3 `LIST` throttling.',
      'Auto Loader checkpoints processed files in scalable RocksDB state, guaranteeing exactly-once ingestion even across restarts and millions of files.',
      'Always specify `cloudFiles.schemaLocation` so inferred schemas persist across runs and schema evolution (`addNewColumns` or rescued `_rescued_data` column) handles unexpected upstream fields without crashing.',
    ],
  },
  {
    category: 'Databricks',
    difficulty: 'Hard',
    question:
      'A GDPR `DELETE` affecting 50 rows out of a 10 TB Delta table forced a 40-minute rewrite of huge Parquet files. How do Deletion Vectors fix this—and what cleanup is still needed?',
    followUpTrap: 'Why don’t Deletion Vectors reduce storage footprint immediately after a huge `DELETE`?',
    keyAnswerPoints: [
      'Deletion Vectors record deleted/updated row positions in tiny compact roaring-bitmap sidecar files, turning slow copy-on-write Parquet rewrites into near-instant metadata updates during `DELETE`/`MERGE`.',
      'Readers apply the bitmap on the fly to skip deleted rows with negligible scan overhead.',
      'Physical old rows remain inside the original Parquet files until you run `REORG TABLE ... APPLY (PURGE)` / `OPTIMIZE` followed by `VACUUM` past retention—essential for true GDPR storage erasure.',
    ],
  },
  {
    category: 'Databricks',
    difficulty: 'Medium',
    question:
      'A bad upstream bug sent `NULL` `user_id` values on 30% of incoming events into a Delta Live Tables (DLT) pipeline. How do you configure Expectations so bad rows don’t poison Gold without silently hiding the outage?',
    followUpTrap: 'Why can `ON VIOLATION DROP ROW` turn into a silent data-loss incident?',
    keyAnswerPoints: [
      'Choose DLT Expectation modes by criticality: `expect` (warn/record metric), `expect_or_drop` (quarantine/drop bad records), or `expect_or_fail` (halt pipeline immediately on severe contract breaches).',
      'Route dropped records to a dedicated quarantine table with error reasons so engineers can inspect and replay after the source bug is fixed.',
      'Blindly using `DROP ROW` hides a 30% volume drop behind a green pipeline status—always alert on dropped-row percentage thresholds.',
    ],
  },
  {
    category: 'Databricks',
    difficulty: 'Easy',
    question:
      'A teammate ran `DROP TABLE gold.orders` in Unity Catalog expecting to delete just the catalog pointer and keep the S3 Parquet data, only to wipe everything. What table type mistake did they make?',
    followUpTrap: 'Why does Databricks generally prefer Managed tables for brand-new lakehouse datasets?',
    keyAnswerPoints: [
      '`DROP TABLE` on a **Managed** table removes both metadata and underlying cloud files (after a short Unity Catalog recovery window), whereas **External** tables drop only the catalog entry and preserve storage files.',
      'Check `DESCRIBE EXTENDED` before dropping or migrating any shared bucket path.',
      'Managed tables let Unity Catalog automate predictive optimization, layout tuning, clean lifecycle deletion, and storage governance without manual bucket path sprawl.',
    ],
  },
  {
    category: 'Databricks',
    difficulty: 'Hard',
    question:
      'Your Silver table receives 2% daily row updates/deletes on 5 TB of history, yet downstream Gold pipelines scan the entire Silver table nightly to recalculate aggregations. How does Change Data Feed (CDF) optimize this?',
    followUpTrap: 'What happens if a slow downstream consumer falls behind the Delta retention window for CDF files?',
    keyAnswerPoints: [
      'Enable `delta.enableChangeDataFeed = true` on Silver so Delta emits row-level `_change_type` (`insert`, `update_preimage`, `update_postimage`, `delete`) alongside commit version and timestamp.',
      'Downstream Gold jobs read only deltas (`readChangeFeed = true`) since their last checkpoint version, slashing nightly compute and supporting clean delete propagation.',
      'If a consumer stalls past `VACUUM`/log retention, the missing CDF versions are purged and the consumer must run a snapshot baseline reload before resuming incremental reads.',
    ],
  },

  // AWS (11) — DEK-047 to DEK-057
  {
    category: 'AWS',
    difficulty: 'Easy',
    question:
      'High-volume ingestion writes 10,000 events/sec to a single S3 folder `s3://lake/events/2027-01-01/` and starts hitting `503 SlowDown` throttling errors. How do you redesign the prefix strategy?',
    followUpTrap: 'Why does over-partitioning by `year/month/day/hour/tenant_id` hurt Athena and Glue performance?',
    keyAnswerPoints: [
      'S3 scales horizontally per prefix (~3,500 PUT/s and ~5,500 GET/s per partitioned prefix); distribute hot writes across random/hashed prefixes or date buckets rather than one hotspot.',
      'Note that modern S3 auto-scales prefixes over time, yet sudden cold bursts still trigger `503 SlowDown` without spread prefixes and exponential backoff retries.',
      'Over-partitioning creates millions of KB-sized Parquet files and bloated Glue metadata listings, inflating Athena scan latency and planning time.',
    ],
  },
  {
    category: 'AWS',
    difficulty: 'Medium',
    question:
      'An upstream vendor occasionally replaces yesterday’s S3 Parquet file in place with corrected rows, and your AWS Glue job with Job Bookmarks completely misses the correction. Why—and what’s the upgrade?',
    followUpTrap: 'What happens if you disable Glue Bookmarks without switching to Iceberg/Delta tracking?',
    keyAnswerPoints: [
      'Glue Job Bookmarks track already-processed S3 object keys/timestamps only; they cannot cleanly detect in-place record updates or provide snapshot-isolated deletes across downstream readers.',
      'Moving to Apache Iceberg tables on S3 lets consumers query incremental snapshot diffs (`snapshot_id` ranges) with full ACID updates, deletes, and time travel.',
      'Simply disabling Glue Bookmarks forces full historical rescans on every run unless you build custom manifest-tracking state tables.',
    ],
  },
  {
    category: 'AWS',
    difficulty: 'Medium',
    question:
      'A Redshift query joining a 2B-row `orders` table to a 500M-row `customers` table shows massive `DS_DIST_BOTH` network redistribution and 100% load on one slice. How do you tune `DISTKEY` and `SORTKEY`?',
    followUpTrap: 'Why can picking `tenant_id` as `DISTKEY` hurt when one enterprise customer owns 60% of rows?',
    keyAnswerPoints: [
      'Set `DISTKEY(customer_id)` on both large joined tables to colocate matching keys on the same compute slices (turning shuffles into `DS_DIST_NONE`), and use `DISTSTYLE ALL` for small dimensions.',
      'Choose `SORTKEY` matching your dominant range filter (`order_date`) so Redshift zone maps skip irrelevant 1 MB blocks quickly.',
      'Skewed `DISTKEY` columns like a giant `tenant_id` overload a single slice’s disk and CPU while sibling slices sit idle—prefer `DISTSTYLE AUTO/EVEN` when skew is severe.',
    ],
  },
  {
    category: 'AWS',
    difficulty: 'Easy',
    question:
      'Product wants both a real-time fraud scoring consumer (<500 ms latency with replay) and an S3 archival stream from the same clickstream. Would you pick Kinesis Data Streams, Firehose, or both?',
    followUpTrap: 'Why can’t a fraud model replay the last 6 hours of events directly from Kinesis Data Firehose?',
    keyAnswerPoints: [
      'Use **Kinesis Data Streams** as the durable, replayable backbone for sub-second fraud consumers (up to 365-day retention with shard iterators).',
      'Attach **Kinesis Data Firehose** consuming from that stream to deliver buffered, Parquet-converted, compressed files directly to S3 with zero fleet management.',
      'Firehose is a fire-and-forget buffered delivery pipeline (60s+ buffer minimum) that retains no replayable log for independent consumers.',
    ],
  },
  {
    category: 'AWS',
    difficulty: 'Medium',
    question:
      'Your team runs both quick 5-minute CSV cleanups and a heavy 6-hour ML feature Spark pipeline. When would you choose AWS Glue ETL vs EMR Serverless?',
    followUpTrap: 'What cost surprise catches teams who run dozens of tiny 30-second Glue ETL jobs every hour?',
    keyAnswerPoints: [
      'Choose **Glue ETL** for fast serverless Spark integration with Glue Catalog, bookmarks, and low ops overhead on standard batch ETL.',
      'Choose **EMR Serverless** for heavy/complex Spark workloads needing tighter Spark version control, custom native libraries, fine-grained vCPU/memory tuning, and lower cost at sustained scale.',
      'Glue enforces minimum DPU billing durations (1-minute minimum on newer versions, historically 10 minutes), making frequent tiny micro-jobs unexpectedly expensive.',
    ],
  },
  {
    category: 'AWS',
    difficulty: 'Easy',
    question:
      'Your monthly Athena bill hit $6,000 because analysts run `SELECT *` against raw uncompressed JSON logs in S3. What are your first four cost levers?',
    followUpTrap: 'Why does compressing a giant CSV with `GZIP` still slow down Athena compared to splittable Parquet + Snappy/ZSTD?',
    keyAnswerPoints: [
      'Convert raw JSON/CSV to columnar **Parquet or Iceberg** with **Snappy/ZSTD** compression so Athena reads only projected columns instead of entire rows.',
      'Partition by commonly filtered date keys, compact tiny files into 128–512 MB objects, and enforce per-workgroup scan-byte cutoffs (`BytesScannedCutoffPerQuery`).',
      'GZIP CSVs are non-splittable (forcing a single reader thread per huge file) and row-oriented—Athena still scans every byte of every unused column.',
    ],
  },
  {
    category: 'AWS',
    difficulty: 'Hard',
    question:
      'Finance runs occasional queries across 80 TB of cold S3 logs while keeping 2 TB of hot marts in Redshift. How do you decide between Redshift Spectrum and moving everything to Redshift Serverless?',
    followUpTrap: 'What causes an unexpected $500 spike from a single poorly written Redshift Spectrum query?',
    keyAnswerPoints: [
      'Use **Redshift Spectrum** to query open Parquet/Iceberg history directly on S3 without duplicating 80 TB into expensive managed Redshift storage.',
      'Use **Redshift Serverless** to auto-scale RPUs for bursty BI/ETL traffic with automatic idle pause instead of paying 24/7 for provisioned nodes.',
      'Spectrum bills **$5 per TB scanned**—one analyst running `SELECT *` without a partition filter across unpartitioned JSON explodes costs instantly.',
    ],
  },
  {
    category: 'AWS',
    difficulty: 'Medium',
    question:
      'You store 500 TB of raw lakehouse history in S3 Standard, even though data older than 90 days is only touched once a quarter for audits. How do you cut storage costs safely?',
    followUpTrap: 'What hidden fee bites you if you transition tiny 20 KB files to Glacier Instant Retrieval or delete them after 20 days?',
    keyAnswerPoints: [
      'Configure S3 Lifecycle policies to transition raw objects >30–90 days to **S3 Standard-IA** or **Glacier Instant Retrieval** (preserving millisecond retrieval for rare audits), or **Intelligent-Tiering** for unpredictable access.',
      'Add a lifecycle rule to abort incomplete multipart uploads after 7 days so orphaned chunks do not silently leak dollars.',
      'IA/Glacier classes enforce minimum object size (128 KB) and minimum storage duration (30–90 days)—short-lived or tiny files trigger early-deletion penalties and per-object transition fees.',
    ],
  },
  {
    category: 'AWS',
    difficulty: 'Easy',
    question:
      'Security requires column-level PII masking and row-level region filters across Athena, Glue, and EMR without duplicating S3 buckets per team. IAM policies can’t express that—what do you use?',
    followUpTrap: 'What causes mysterious `AccessDenied` errors right after enabling Lake Formation on an existing bucket?',
    keyAnswerPoints: [
      'Adopt **AWS Lake Formation** with LF-Tags and data-cell filters to enforce centralized table, column, and row-level permissions across Athena, Glue, Redshift Spectrum, and EMR.',
      'Users query through Lake Formation’s vended short-lived credentials instead of holding broad raw `s3:GetObject` IAM rights.',
      'Leaving conflicting legacy IAM bucket policies or `IAMAllowedPrincipals` defaults mixed with Lake Formation grants triggers subtle `AccessDenied` errors—migrate permissions cleanly per database.',
    ],
  },
  {
    category: 'AWS',
    difficulty: 'Medium',
    question:
      'Every day at midnight 50,000 files land in S3 within 2 minutes, triggering Lambda directly and causing throttling/dropped events. How do you decouple this with SQS vs EventBridge?',
    followUpTrap: 'What happens if your SQS queue’s `VisibilityTimeout` is shorter than your Lambda’s actual runtime?',
    keyAnswerPoints: [
      'Put **SQS** (+ a **Dead-Letter Queue**) in front of Lambda to buffer bursts smoothly, throttle concurrency via batch size, and retry transient failures safely.',
      'Use **EventBridge** upstream when multiple independent subscribers (Glue, Step Functions, Slack, Snowflake) need filtered routing on the same S3 event.',
      'If `VisibilityTimeout` < Lambda timeout, SQS assumes processing died and re-delivers the same message to a second Lambda simultaneously, triggering duplicate writes.',
    ],
  },
  {
    category: 'AWS',
    difficulty: 'Hard',
    question:
      'One enterprise client generates 40% of platform traffic, and because your Kinesis producer uses `tenant_id` as the partition key, you hit `ProvisionedThroughputExceededException` even though the stream is only 30% utilized overall. Fix it.',
    followUpTrap: 'What trade-off do you accept if you append a random suffix (`tenant_id + "#" + rand(0,9)`) to the partition key?',
    keyAnswerPoints: [
      'Each Kinesis shard caps writes at **1 MB/sec or 1,000 records/sec**; keying strictly on a whale `tenant_id` sends 40% of load to one hot shard while siblings sit idle.',
      'Switch to high-cardinality composite/hashed keys (`tenant_id + random_salt` or `event_id`) and evaluate Kinesis **On-Demand** mode or targeted shard splitting.',
      'Salting keys eliminates hot shards immediately, but breaks strict FIFO ordering *across* the same tenant’s events—downstream consumers must reorder by event timestamp/sequence.',
    ],
  },

  // Azure (11) — DEK-058 to DEK-068
  {
    category: 'Azure',
    difficulty: 'Easy',
    question:
      'A Spark job writing 5,000 partitions onto standard Azure Blob Storage stalls for 20 minutes during commit while the exact same job finishes in 40 seconds on ADLS Gen2. Why?',
    followUpTrap: 'Why can’t you safely toggle Hierarchical Namespace on a massive live Blob container without planning downtime?',
    keyAnswerPoints: [
      'ADLS Gen2 enables **Hierarchical Namespace (HNS)**, providing true O(1) atomic directory renames and POSIX ACLs essential for Spark/Delta commit protocols.',
      'Standard flat Blob storage simulates directories via name prefixes, so every Spark directory rename copies and deletes every individual file one by one.',
      'HNS is a structural storage account capability (migration requires offline checks/tooling), so always enable it at provisioning time for any analytics lake.',
    ],
  },
  {
    category: 'Azure',
    difficulty: 'Medium',
    question:
      'Your team built a complex row-by-row JSON transformation inside an Azure Data Factory `ForEach` loop over 10,000 files, and it runs for 5 hours. How should you split responsibilities between ADF and Databricks?',
    followUpTrap: 'When is ADF Mapping Data Flows actually the wrong choice over Databricks Workflows?',
    keyAnswerPoints: [
      'Use **ADF** for enterprise ingestion connectors (on-prem SQL Server, SAP, SharePoint), scheduling, and high-level orchestration.',
      'Offload heavy distributed transforms, JSON shredding, Delta Lake merges, and DLT pipelines to **Databricks Workflows** running native Spark/Photon.',
      'ADF activity loops incur per-activity orchestration overhead and higher cost for complex custom code/testing compared to version-controlled Spark notebooks or Python wheels in Databricks.',
    ],
  },
  {
    category: 'Azure',
    difficulty: 'Medium',
    question:
      'Your org has copies of the exact same `orders` Delta table inside Azure Synapse, Databricks storage, and Power BI Import datasets—always out of sync. How does Microsoft Fabric OneLake address this?',
    followUpTrap: 'What hidden latency or egress risk comes with creating OneLake Shortcuts pointing to AWS S3 or cross-region ADLS?',
    keyAnswerPoints: [
      'OneLake provides a single tenant-wide logical Delta-Parquet lake shared directly across Fabric Spark, Data Warehouse, and Power BI Direct Lake without ETL copies.',
      '**Shortcuts** mount external ADLS Gen2/S3/GCS folders virtually so every engine reads the exact same source of truth.',
      'Shortcuts eliminate storage duplication, yet queries still pay source-cloud egress fees and cross-region network latency on cold scans.',
    ],
  },
  {
    category: 'Azure',
    difficulty: 'Easy',
    question:
      'Your architect needs to ingest 100,000 IoT sensor ticks/sec for analytics, while also dispatching order-refund commands that require per-message dead-lettering and strict FIFO sessions. One tool or two?',
    followUpTrap: 'Why can’t Event Hubs selectively delete one processed command message like Service Bus does?',
    keyAnswerPoints: [
      'Use **Event Hubs** for high-throughput partitioned telemetry streaming (Kafka protocol compatible, replayable offsets) feeding Spark/Stream Analytics.',
      'Use **Service Bus** for transactional enterprise messaging needing per-message locks, selective completion/abandonment, scheduled delivery, and rich DLQs.',
      'Event Hubs is an append-only partitioned log—consumers advance cursor offsets rather than deleting individual messages inside the partition.',
    ],
  },
  {
    category: 'Azure',
    difficulty: 'Medium',
    question:
      'A Synapse Dedicated SQL Pool query joining a 1B-row fact table with a 200 MB dimension table triggers massive `ShuffleMoveOperation` steps in the query plan. How do you fix the distribution types?',
    followUpTrap: 'What happens if you mistakenly mark a 15 GB table as `REPLICATE` distribution?',
    keyAnswerPoints: [
      'Use **Hash** distribution on large facts (>2 GB) keyed on the high-cardinality join column, **Replicated** on small read-heavy dimensions (<2 GB) so every compute node holds a local copy, and **Round-Robin** strictly for staging loads.',
      'Verify hash keys have low skew so data stays balanced across all 60 distributions.',
      'Replicating a 15 GB table copies 15 GB onto *every* compute node (60x space/rebuild cost on DWU scale-outs), starving memory and tanking write performance.',
    ],
  },
  {
    category: 'Azure',
    difficulty: 'Hard',
    question:
      'Security just banned static storage account keys and public storage endpoints across your Azure data platform. How do you connect ADF and Databricks to ADLS Gen2 securely?',
    followUpTrap: 'Why do Private Endpoint connections often fail with `BlobNotFound` or public-IP timeouts right after deployment?',
    keyAnswerPoints: [
      'Authenticate ADF and Databricks using **Managed Identity** (or Service Principal via Unity Catalog Storage Credentials) with RBAC roles (`Storage Blob Data Contributor`) instead of long-lived access keys.',
      'Disable public network access on ADLS Gen2 and route traffic through **Private Endpoints (Azure Private Link)** inside your VNet.',
      'Broken private DNS zones (`privatelink.dfs.core.windows.net`) cause workloads to resolve the public IP instead of the private NIC—always validate DNS resolution from inside every subnet.',
    ],
  },
  {
    category: 'Azure',
    difficulty: 'Easy',
    question:
      'Your Azure Databricks dev clusters stay idle overnight and your nightly batch pipeline pays full on-demand VM rates on every node. What two quick settings cut spend fast?',
    followUpTrap: 'Why should you NEVER put the Spark Driver node on an Azure Spot VM?',
    keyAnswerPoints: [
      'Enable aggressive **auto-termination** (10–20 min idle) on interactive clusters and schedule **Job Clusters** with autoscaling min/max bounds for production.',
      'Use **Azure Spot VMs** (with on-demand fallback) for stateless Spark worker nodes on fault-tolerant batch stages to slash VM spend 60–80%.',
      'If a Spot VM evicts the **Driver**, the entire Spark job crashes and loses all stage progress—always pin the Driver node to On-Demand.',
    ],
  },
  {
    category: 'Azure',
    difficulty: 'Medium',
    question:
      'Finance needs nightly extracts from an on-prem SQL Server sitting inside a locked corporate data center with zero public inbound ports. How do you pull it into ADLS Gen2 with ADF?',
    followUpTrap: 'What breaks your 2 AM SLA if you deploy only a single Self-Hosted Integration Runtime node?',
    keyAnswerPoints: [
      'Install ADF **Self-Hosted Integration Runtime (SHIR)** on a Windows VM inside the private network; SHIR initiates outbound encrypted HTTPS connections so zero inbound firewall holes are required.',
      'Size SHIR CPU/memory/network bandwidth to handle concurrent copy jobs without throttling on-prem DB I/O.',
      'A single SHIR node is a single point of failure (OS patches or reboots kill nightly loads)—deploy at least 2 nodes in an active-active cluster for HA failover.',
    ],
  },
  {
    category: 'Azure',
    difficulty: 'Easy',
    question:
      'A security audit flagged Postgres passwords and API tokens hardcoded inside Databricks notebooks and ADF JSON templates committed to Git. How do you remediate this cleanly?',
    followUpTrap: 'What happens if an engineer prints `dbutils.secrets.get(...)` directly to notebook stdout?',
    keyAnswerPoints: [
      'Rotate every leaked credential immediately, store them in **Azure Key Vault**, and wire them through Key Vault–backed Databricks secret scopes and ADF Linked Service Key Vault references.',
      'Restrict Key Vault access using RBAC + Private Link so developers never read raw production secrets directly.',
      'Databricks auto-redacts printed secrets in logs/stdout (`[REDACTED]`), yet string-manipulating or writing secrets to Delta/DBFS bypasses redaction—never materialize secrets outside memory.',
    ],
  },
  {
    category: 'Azure',
    difficulty: 'Medium',
    question:
      'A partner company on GCP needs live access to your 4 TB Azure Delta table every morning, and you refuse to build nightly SFTP dumps or duplicate storage. How do you share it?',
    followUpTrap: 'Which cloud bill surprises teams after sharing a hot 4 TB table across clouds via Delta Sharing?',
    keyAnswerPoints: [
      'Use **Delta Sharing** (open protocol built into Unity Catalog) to grant read-only access to live Delta tables via short-lived pre-signed URLs without copying data.',
      'Recipients read directly from Spark, pandas, Power BI, or BigQuery with full token rotation, table-level ACLs, and audit logging.',
      'Storage stays single-copy, yet every full scan pulled out of Azure into GCP accrues **outbound cross-cloud egress fees**—expose pre-aggregated or partitioned Gold tables, not raw bronze.',
    ],
  },
  {
    category: 'Azure',
    difficulty: 'Hard',
    question:
      'You need 1-minute tumbling aggregations on clickstream telemetry from Event Hubs. One team proposes Azure Stream Analytics; another proposes Databricks Structured Streaming. How do you decide?',
    followUpTrap: 'What happens in both engines when events arrive 15 minutes late from offline mobile clients?',
    keyAnswerPoints: [
      'Pick **Azure Stream Analytics (ASA)** for straightforward SQL windowing/alerting with near-zero cluster ops, low setup time, and built-in Event Hubs connectors.',
      'Pick **Spark Structured Streaming** when you need complex stateful joins, custom Python/ML inference, Delta Lake CDC upserts, or unified batch+streaming Lakehouse logic.',
      'Both require explicit **event-time watermarking / late-arrival tolerance policies**: events arriving beyond the watermark window are dropped or redirected to a separate late-data side output.',
    ],
  },

  // GCP (11) — DEK-069 to DEK-079
  {
    category: 'GCP',
    difficulty: 'Easy',
    question:
      'An analyst ran `SELECT COUNT(*) FROM events` without a date filter on a 12 TB BigQuery table and burned $75 in 4 seconds. How do you combine partitioning, clustering, and guardrails to prevent repeats?',
    followUpTrap: 'Why does clustering *without* partitioning often fail to block runaway On-Demand scan costs?',
    keyAnswerPoints: [
      'Partition by `event_date` (coarse hard boundaries) and enable `require_partition_filter = TRUE` so un-filtered full-table queries are rejected at planning time.',
      'Cluster inside each partition (up to 4 columns like `tenant_id`, `event_type`) to accelerate selective filters and automatically reduce bytes billed on scans.',
      'BigQuery estimates guaranteed byte pruning cleanly for partitions upfront; clustering reduces actual scanned bytes dynamically, making it great for savings *after* partition guards are in place.',
    ],
  },
  {
    category: 'GCP',
    difficulty: 'Medium',
    question:
      'Your BigQuery On-Demand bill swings wildly from $4k to $22k/month depending on analyst ad-hoc queries and weekend backfills. How do you evaluate moving to BigQuery Editions (Slot Reservations)?',
    followUpTrap: 'What happens to executive Looker dashboards if ETL backfills and BI queries share the exact same autoscaling slot reservation?',
    keyAnswerPoints: [
      'On-Demand bills per TB scanned (best for spiky, low-volume exploration); **Editions** bills slot-hours with autoscaling and baseline commitments (ideal for heavy predictable workloads or frequent joins/re-scans).',
      'Use `INFORMATION_SCHEMA.JOBS` to compare bytes-scanned cost vs average/p95 slot utilization before committing.',
      'Create separate **Reservations** (e.g., `BI_INTERACTIVE` vs `ETL_BACKFILL`) so a giant weekend backfill saturates only its own slot pool and never queues executive dashboards.',
    ],
  },
  {
    category: 'GCP',
    difficulty: 'Medium',
    question:
      'Your team currently maintains two separate codebases—Spark for nightly historical backfills and a separate microservice for streaming sessionization—and their metrics never match. How does Dataflow (Apache Beam) unify them?',
    followUpTrap: 'What causes Dataflow streaming workers to OOM or stall under heavy late-arriving windowed joins?',
    keyAnswerPoints: [
      'Write a single **Apache Beam** DAG running on managed Dataflow that executes identical event-time windowing, watermark tracking, allowed lateness, and trigger logic across both streaming and batch replays.',
      'Enable **Streaming Engine** to offload shuffle and state storage from worker VMs onto Google’s managed service.',
      'Unbounded state accumulation (e.g., overly huge session windows or long allowed-lateness TTLs without cleanup) bloats state memory—tune window bounds and inspect backpressure metrics.',
    ],
  },
  {
    category: 'GCP',
    difficulty: 'Easy',
    question:
      'Your billing microservice receives duplicate Pub/Sub messages during peak traffic and double-charges users 0.2% of the time. Is Pub/Sub broken?',
    followUpTrap: 'Does enabling Pub/Sub "exactly-once delivery" on pull subscriptions eliminate the need for idempotent writes downstream?',
    keyAnswerPoints: [
      'No—Pub/Sub guarantees **at-least-once delivery** by default; network ack timeouts and worker restarts routinely redeliver valid messages.',
      'Consumers must always be idempotent, deduplicating on `message_id` or business transaction PK before charging or appending.',
      'Even with Pub/Sub’s exactly-once subscription option, downstream network drops *after* receiving the message can still cause retries—idempotent sinks remain mandatory plus a **Dead-Letter Topic** for poison messages.',
    ],
  },
  {
    category: 'GCP',
    difficulty: 'Medium',
    question:
      'You provisioned a 10-node Cloud Bigtable cluster for time-series IoT ingestion, yet CPU hit 100% on Node #1 while Nodes #2–#10 sit at 3%. What row-key mistake did you make?',
    followUpTrap: 'Why does reversing the timestamp (`Long.MAX_VALUE - ts`) alone NOT fix write hotspotting?',
    keyAnswerPoints: [
      'Starting row keys with sequential timestamps (or monotonically increasing IDs) routes 100% of current writes to a single tablet range on one node.',
      'Design row keys starting with a high-cardinality prefix (`device_id` or hash bucket prefix) followed by reverse timestamp so newest readings scatter across all tablets yet scan fast per device.',
      'Reverse timestamps still cluster all *current* writes onto the very start of the keyspace—only a distributed entity/hash prefix balances writes across every cluster node.',
    ],
  },
  {
    category: 'GCP',
    difficulty: 'Easy',
    question:
      'Analysts want SQL governance, row-level security, and fast dashboards over Parquet and Iceberg files sitting in Cloud Storage without duplicating them into native BigQuery tables. What do you configure?',
    followUpTrap: 'Why does skipping GCS Lifecycle rules on your raw landing bucket quietly waste thousands over a year?',
    keyAnswerPoints: [
      'Expose the GCS Parquet/Iceberg paths as **BigLake tables** using delegated Cloud Resource connections, giving unified fine-grained column/row-level IAM security and optional metadata caching across BigQuery and Spark.',
      'Users query open files directly without holding raw GCS bucket read permissions.',
      'Raw historical files older than 90 days left in Standard GCS cost much more than Nearline/Coldline/Archive—attach lifecycle tiering rules matching your audit access frequency.',
    ],
  },
  {
    category: 'GCP',
    difficulty: 'Hard',
    question:
      'Your real-time pipeline streams 50,000 events/sec into BigQuery using legacy `tabledata.insertAll`, bills keep climbing, and compliance GDPR `DELETE` jobs fail with "would affect rows in the streaming buffer". How do you fix it?',
    followUpTrap: 'Difference between BigQuery Storage Write API `committed` vs `pending` mode?',
    keyAnswerPoints: [
      'Migrate from legacy streaming inserts to the **BigQuery Storage Write API** (gRPC), which lowers ingestion cost, boosts throughput, supports exactly-once offsets, and makes rows immediately available for DML (`UPDATE`/`DELETE`).',
      'Handle schema alignment via Protobuf definitions matching target table schemas.',
      '`committed` mode makes rows immediately queryable as records land (ideal for real-time streams); `pending` mode buffers a batch and commits all rows atomically at once (ideal for micro-batch CDC loads).',
    ],
  },
  {
    category: 'GCP',
    difficulty: 'Medium',
    question:
      'Your Cloud Composer (managed Airflow) environment constantly hits DAG parse timeouts and high scheduler CPU after crossing 150 DAGs. What are your top tuning steps?',
    followUpTrap: 'Why does leaving the sample/example DAGs enabled waste Composer scheduler headroom?',
    keyAnswerPoints: [
      'Upgrade scheduler CPU/RAM to match DAG count, eliminate heavy top-level Python imports/API calls inside DAG files, and convert polling sensors to Deferrable Operators on the async triggerer.',
      'Increase `min_file_process_interval` slightly if sub-10-second change detection isn’t required.',
      'Example DAGs and dead archived files still get scanned and parsed repeatedly on every scheduler cycle—disable `load_examples` and prune unused files from the DAGs bucket.',
    ],
  },
  {
    category: 'GCP',
    difficulty: 'Easy',
    question:
      'A team keeps a 20-node Dataproc cluster running 24/7 for two 45-minute Spark jobs per day "to save startup time." How do you respond?',
    followUpTrap: 'What must you externalize to GCS/BigQuery before safely switching to ephemeral Dataproc clusters?',
    keyAnswerPoints: [
      'Replace persistent idle clusters with **ephemeral Dataproc clusters** (or Dataproc Serverless batches) spun up per workflow via Workflow Templates/Airflow and auto-deleted on completion.',
      'Startup takes only ~60–90 seconds, saving >90% of idle compute cost with clean reproducible cluster environments every run.',
      'Never store data on cluster HDFS—externalize all input/output tables to GCS/BigQuery and store metadata in Dataproc Metastore (Hive/Iceberg) so teardown loses zero state.',
    ],
  },
  {
    category: 'GCP',
    difficulty: 'Medium',
    question:
      'Executive Looker dashboards hit the same 2 TB fact table 500 times a morning and take 8–12 seconds per chart click. How do BigQuery BI Engine and Materialized Views help?',
    followUpTrap: 'Why won’t BigQuery automatically rewrite a query using a Materialized View if it contains complex `LEFT JOIN`s or UDFs?',
    keyAnswerPoints: [
      'Enable **BigQuery BI Engine** to cache hot column chunks in memory inside BigQuery for sub-second interactive Looker/SQL dashboard response times.',
      'Add **Materialized Views** on pre-aggregated rollups so BigQuery automatically routes eligible summary queries to tiny precomputed tables while staying incrementally fresh.',
      'BigQuery MVs restrict supported SQL (limited join shapes, no non-deterministic functions/arbitrary UDFs)—check `mv_eligibility` or fall back to scheduled summary tables.',
    ],
  },
  {
    category: 'GCP',
    difficulty: 'Hard',
    question:
      'A nightly BigQuery SQL job suddenly takes 45 minutes instead of 4 minutes and fails with `Resources exceeded during query execution`. Where do you look in the execution graph?',
    followUpTrap: 'Why can a single `NULL` key inside a massive `JOIN` trigger catastrophic shuffle spill?',
    keyAnswerPoints: [
      'Inspect the **Execution Graph** for `shuffle bytes spilled to disk`, stage skew (max worker time >> avg worker time), and unexpected `CROSS JOIN` or `UNNEST` row explosions.',
      'Replace wide `SELECT *` prior to joins, filter early, avoid unnecessary `ORDER BY` on huge intermediate CTEs, and split skewed keys if needed.',
      'Millions of rows sharing a single `NULL` or default placeholder join key funnel into one single worker slot, exhausting RAM and spilling violently to disk—filter or salt nulls prior to joining.',
    ],
  },

  // Kafka (11) — DEK-080 to DEK-090
  {
    category: 'Kafka',
    difficulty: 'Easy',
    question:
      'Your `order-events` topic has 12 partitions, and a downstream fulfillment service complains it occasionally sees `SHIPPED` before `CREATED` for the same order. Why is Kafka delivering out of order?',
    followUpTrap: 'If your topic grows from 12 to 24 partitions later, what happens to ordering for in-flight orders?',
    keyAnswerPoints: [
      'Kafka guarantees strict FIFO ordering **only within a single partition**, never across an entire multi-partition topic.',
      'Key every producer message by `order_id` (not `null` / round-robin) so all lifecycle transitions for the same order always land on the same partition.',
      'Expanding partition count changes `hash(key) % num_partitions` routing, so new events for an existing order can land on a different partition than older unconsumed events—drain or version topics when scaling partitions.',
    ],
  },
  {
    category: 'Kafka',
    difficulty: 'Medium',
    question:
      'Every time one consumer pod restarts—or processes a slightly slower 6-minute batch—the entire 20-pod consumer group freezes for 40 seconds and lags spike across all partitions. Diagnose and fix it.',
    followUpTrap: 'Why does shrinking `max.poll.records` often stop rebalance storms faster than increasing memory?',
    keyAnswerPoints: [
      'Eager stop-the-world consumer group rebalances pause every consumer whenever a member leaves/joins or misses `max.poll.interval.ms` heartbeat deadlines.',
      'Switch to **`CooperativeStickyAssignor`** (incremental rebalancing) and tune `session.timeout.ms`, `static group membership` (`group.instance.id`), and batch sizes.',
      'Lower `max.poll.records` so each poll batch finishes safely *before* `max.poll.interval.ms` expires, preventing the broker from mistakenly kicking healthy slow workers out of the group.',
    ],
  },
  {
    category: 'Kafka',
    difficulty: 'Medium',
    question:
      'A financial payments team asks whether `acks=1` is safe enough since their Kafka broker has replication factor 3. How do you explain the durability risk and configure it properly?',
    followUpTrap: 'If you set `acks=all` + `min.insync.replicas=2` on an RF=3 topic, what happens to writes if 2 brokers go down?',
    keyAnswerPoints: [
      '`acks=1` returns success the moment the **leader** writes locally—if that leader crashes before followers replicate, the acknowledged payment is permanently lost.',
      'Require **`acks=all`** combined with **`min.insync.replicas=2`** (with `replication.factor=3`) so every committed message exists on at least 2 durable brokers before returning ack.',
      'When 2 of 3 brokers fail (only 1 ISR left), producers intentionally fail fast (`NotEnoughReplicasException`)—choosing consistency/durability over risking silent data loss.',
    ],
  },
  {
    category: 'Kafka',
    difficulty: 'Easy',
    question:
      'Your Kafka consumer lag doubled during a traffic spike, so an engineer autoscaled the consumer deployment from 12 pods to 30 pods on a 12-partition topic—yet throughput didn’t budge. Why?',
    followUpTrap: 'What trade-off stops teams from just creating every Kafka topic with 1,000 partitions on day one?',
    keyAnswerPoints: [
      'Inside a single consumer group, each partition can be assigned to **at most one consumer** at a time—18 of those 30 pods sit completely idle.',
      'To scale past partition count, either process work asynchronously inside pods (preserving offsets safely), add partitions (mind key routing), or split topics cleanly.',
      'Thousands of partitions multiply open file descriptors, broker memory, controller failover time, and end-to-end replication latency—right-size partitions based on target throughput.',
    ],
  },
  {
    category: 'Kafka',
    difficulty: 'Medium',
    question:
      'You publish a `customer-profiles` topic representing latest entity state; a new warehouse consumer needs to bootstrap all 50M customers, including ones unchanged for 3 years. Time retention already purged them—what config solves this?',
    followUpTrap: 'How do you truly delete a customer from a compacted topic under GDPR?',
    keyAnswerPoints: [
      'Switch the topic from delete/time retention to **`cleanup.policy=compact`** (log compaction), which retains at least the latest value for every unique message key indefinitely regardless of age.',
      'You can combine `compact,delete` only if you intentionally want stale entities purged after a max TTL.',
      'To remove a key from a compacted topic, emit a **tombstone** record (same key, `NULL` value) so compaction eventually purges older values and downstream sinks propagate the delete.',
    ],
  },
  {
    category: 'Kafka',
    difficulty: 'Hard',
    question:
      'During flaky network blips, producer retries write duplicate events to your Kafka topic even though `retries > 0` is configured. How does `enable.idempotence=true` prevent that?',
    followUpTrap: 'What gap does `enable.idempotence=true` still NOT cover when writing atomically across two topics?',
    keyAnswerPoints: [
      'Idempotent producers assign each session a unique **Producer ID (PID)** and monotonic per-partition sequence number; brokers detect and silently deduplicate retried sends that already landed.',
      'Modern Kafka clients pair idempotence automatically with `acks=all` and bounded `max.in.flight.requests.per.connection` (<=5) to preserve order on retries.',
      'PID sequence deduplication covers *one producer session writing to one partition*—atomic read-process-write across multiple partitions/topics requires Kafka **Transactions** (`transactional.id` + consumer `read_committed`).',
    ],
  },
  {
    category: 'Kafka',
    difficulty: 'Easy',
    question:
      'A producer team dropped a required `currency` field from an Avro schema without a default value and broke 5 downstream warehouse consumers. How do Schema Registry compatibility modes catch this?',
    followUpTrap: 'Difference between `BACKWARD` and `FORWARD` compatibility during rolling deploys?',
    keyAnswerPoints: [
      'Register schemas in **Schema Registry** and enforce `BACKWARD` (default) or `FULL` compatibility in CI so breaking deletions/renames fail before reaching Kafka brokers.',
      'Always add new fields as optional with default values first, migrate readers, and retire old fields in a later cycle.',
      '`BACKWARD` ensures *new* consumers can read *old* messages (upgrade consumers first); `FORWARD` ensures *old* consumers can read *new* messages (upgrade producers first); `FULL` guarantees both.',
    ],
  },
  {
    category: 'Kafka',
    difficulty: 'Medium',
    question:
      'A Kafka broker running on a 64 GB RAM box was tuned with a 48 GB JVM heap, and throughput suddenly collapsed under heavy GC pauses and disk I/O spikes. Why did bigger heap make Kafka slower?',
    followUpTrap: 'How does Linux `sendfile` zero-copy let Kafka serve consumers at gigabytes/sec?',
    keyAnswerPoints: [
      'Kafka relies heavily on the **OS page cache** (outside the JVM heap) to buffer active topic segments in RAM—giving 48 GB to JVM starved the OS page cache and triggered massive GC pauses.',
      'Standard Kafka broker sizing keeps JVM heap modest (~6–8 GB max) and leaves the remaining RAM for Linux page cache.',
      'With zero-copy `sendfile()`, the OS transfers bytes straight from page cache to the network socket buffer without copying data into JVM heap space.',
    ],
  },
  {
    category: 'Kafka',
    difficulty: 'Hard',
    question:
      'One malformed JSON "poison pill" landed in partition 4 of a Kafka topic, and your consumer throws a deserialization exception in an infinite retry loop—halting every subsequent event on that partition for hours. Fix it.',
    followUpTrap: 'Why should your Dead-Letter Topic preserve raw bytes and error headers instead of re-serializing the parsed object?',
    keyAnswerPoints: [
      'Wrap deserializers in an error-handling deserializer that catches malformed payloads, logs metadata, publishes the raw record + exception context to a **Dead-Letter Topic (DLT)**, and advances the offset.',
      'Alert on any non-zero DLT publish rate so upstream producer bugs get fixed quickly without stalling healthy traffic.',
      'Preserving original raw bytes + topic/partition/offset/exception headers enables exact forensic inspection and safe replay once parsing logic or schema bugs are patched.',
    ],
  },
  {
    category: 'Kafka',
    difficulty: 'Medium',
    question:
      'Your Grafana alert only watches raw consumer lag count (`> 100k messages`). On a high-volume clickstream that’s 2 seconds of backlog (fine), while on a slow payouts topic 10k messages is a 4-hour SLA breach. What should you track instead?',
    followUpTrap: 'Why can zero message lag still hide a completely stalled upstream producer?',
    keyAnswerPoints: [
      'Track **both lag count AND time lag** (age of the oldest unprocessed message / estimated seconds to drain) per consumer group and per partition.',
      'Alert on *trend/slope* (lag growing steadily faster than consumption rate) and partition imbalance, not a one-size-fits-all raw message count.',
      'Zero lag simply means consumers caught up to the end offset—monitor producer ingest rate / freshness independently so silent upstream outages trigger alerts.',
    ],
  },
  {
    category: 'Kafka',
    difficulty: 'Easy',
    question:
      'A team of 4 engineers wants to trigger one simple order-email worker from a checkout service and is debating self-managing Kafka vs AWS SQS / GCP Pub/Sub. How do you advise them?',
    followUpTrap: 'When does switching from SQS to Kafka genuinely become worth the operational cost?',
    keyAnswerPoints: [
      'For point-to-point background jobs with a single worker and no multi-day replay needs, managed **SQS / Pub/Sub** wins decisively on zero broker ops, automatic scaling, and cost.',
      'Self-managing Kafka (KRaft controllers, disk sizing, TLS, upgrades, rebalancing) carries substantial ops overhead that is wasteful for simple job queues.',
      'Move to Kafka (or managed MSK/Confluent) when you need high-throughput fan-out to *many* independent consumers, long replayable event history, compaction, or strict per-key ordering.',
    ],
  },

  // CDC (10) — DEK-091 to DEK-100
  {
    category: 'CDC',
    difficulty: 'Easy',
    question:
      'Analytics pulls from Postgres every 15 minutes with `SELECT * FROM orders WHERE updated_at > :last_run`, hammering the primary DB CPU and mysteriously missing canceled/deleted rows. What’s the architectural upgrade?',
    followUpTrap: 'What intermediate row changes does query polling permanently lose between 15-minute runs?',
    keyAnswerPoints: [
      'Switch to **log-based CDC (Debezium / managed DMS / Datastream)** reading the database WAL/binlog asynchronously with minimal OLTP query load.',
      'Log-based CDC captures hard `DELETE` operations automatically (no missed deleted rows) and guarantees complete change audit fidelity.',
      'Query polling only observes the final row state every 15 minutes—if an order jumped `PENDING -> PAID -> REFUNDED` between polls, polling misses the intermediate `PAID` state entirely.',
    ],
  },
  {
    category: 'CDC',
    difficulty: 'Medium',
    question:
      'Your checkout service updates Postgres and then calls `kafka.send(order_event)` right afterward—and during network blips, 0.1% of orders exist in Postgres with zero Kafka event. How does the Outbox Pattern close that gap?',
    followUpTrap: 'What makes a dual-write try/catch block still vulnerable to inconsistency?',
    keyAnswerPoints: [
      'Write the domain row (`orders`) and the outbound event row (`outbox_events`) inside the **exact same local ACID DB transaction**, then let Debezium stream the outbox table reliably into Kafka.',
      'Period cleanup/partitioning drops already-shipped outbox rows so the table stays tiny.',
      'Application-level dual writes cannot span DB and Kafka atomically: if the process crashes right after DB commit (before Kafka send) or right after Kafka send (before DB commit), the two systems drift silently.',
    ],
  },
  {
    category: 'CDC',
    difficulty: 'Medium',
    question:
      'You need to attach Debezium to a busy 5 TB production Postgres table with zero write downtime for checkout traffic. How does initial snapshotting transition cleanly into live streaming?',
    followUpTrap: 'Why does skipping snapshot throttling or holding open old snapshot slots risk taking down the primary DB?',
    keyAnswerPoints: [
      'Use Debezium’s **incremental (watermarked) snapshot** mode rather than holding a long table lock: it reads primary-key chunks incrementally while interleaving live WAL events and resolving conflicts via watermark signals.',
      'Once baseline catches up, Debezium seamlessly continues streaming from the recorded WAL LSN offset with zero missed or duplicate events.',
      'Unthrottled full-table snapshot queries saturate primary disk I/O and bloat replication lag/WAL retention—always point heavy reads carefully or throttle chunk sizes during off-peak hours.',
    ],
  },
  {
    category: 'CDC',
    difficulty: 'Hard',
    question:
      'A backend engineer ran `ALTER TABLE users DROP COLUMN legacy_phone` and narrowed `score` from `BIGINT` to `INT` on Friday night—immediately breaking your Debezium-to-Snowflake/Delta CDC sink. How do you protect CDC schema evolution?',
    followUpTrap: 'Why do additive nullable columns usually flow cleanly while column drops/narrowing break downstream sinks?',
    keyAnswerPoints: [
      'Pair Debezium with **Schema Registry (Avro/Protobuf)** enforcing compatibility rules and add CI contract gates notifying the data team before destructive OLTP DDL runs.',
      'Adopt expand-and-contract migrations: add new columns nullable, backfill, migrate consumers, and drop legacy columns only after sinks decouple.',
      'Additive nullable columns preserve old reads safely via defaults; dropping columns or narrowing types breaks typed sink schemas and historical Parquet/Iceberg union merges.',
    ],
  },
  {
    category: 'CDC',
    difficulty: 'Medium',
    question:
      'Your streaming job reading a Debezium CDC compacted Kafka topic crashed with `NullPointerException: payload is null` right after a user deleted their account. What arrived on the topic?',
    followUpTrap: 'Why does Debezium send BOTH a delete event (`op="d"`) AND a `NULL`-value tombstone record?',
    keyAnswerPoints: [
      'A delete in a compacted CDC topic emits two records for the same key: the delete envelope (`op="d"`, `before` payload) followed by a **`NULL`-value tombstone**.',
      'Downstream consumers must handle `value == null` safely (skipping or acknowledging offset) instead of assuming every message deserializes to an object.',
      'The `op="d"` event tells warehouse/downstream consumers *what* was deleted and when, while the `NULL` tombstone instructs Kafka log compaction to permanently purge that key from the topic later.',
    ],
  },
  {
    category: 'CDC',
    difficulty: 'Easy',
    question:
      'Compliance asks how your warehouse tracks deleted orders while still letting Finance verify historical revenue totals before the deletion occurred. How do you land hard deletes from CDC?',
    followUpTrap: 'When is a soft-delete `_deleted = true` flag NOT compliant enough and you must run a physical purge?',
    keyAnswerPoints: [
      'Translate CDC delete events (`op="d"`) into soft-deletes (`_deleted = true`, `_deleted_at`) or expire the active SCD Type 2 row (`valid_to = commit_ts`) in Silver/Gold instead of running blind physical `DELETE`s.',
      'Analytics views filter `WHERE NOT _deleted` by default while Finance audits can still reconstruct point-in-time historical snapshots.',
      'For **GDPR / Right-to-Erasure** requests on PII, soft-deletes are insufficient—physically purge or crypto-shred the user’s identifiable columns across warehouse tables and backups.',
    ],
  },
  {
    category: 'CDC',
    difficulty: 'Hard',
    question:
      'Your Debezium connector stopped Friday afternoon due to an expired credential, and on Sunday night your primary production Postgres database crashed with `disk full`! Explain the root cause and safeguard.',
    followUpTrap: 'Why doesn’t restarting Postgres free the disk space until the stalled replication slot is dropped or caught up?',
    keyAnswerPoints: [
      'An inactive Postgres **logical replication slot** instructs Postgres to retain *every* WAL segment since the connector’s last acknowledged LSN—48 hours of busy writes filled 100% of disk.',
      'Always set **`max_slot_wal_keep_size`** (hard safety cap) in Postgres and page on-call early on replication slot lag (GB retained), long before disk approaches 80%.',
      'Postgres refuses to recycle WAL segments locked by an open slot even across restarts; on-call must either resume the connector fast or drop the slot (accepting a subsequent CDC re-snapshot).',
    ],
  },
  {
    category: 'CDC',
    difficulty: 'Medium',
    question:
      'During a CDC replay after an outage, an older `UPDATE` event arrived at your lakehouse `MERGE` slightly after a newer `UPDATE` for the same order, overwriting the live status back to `PENDING`. Fix the ordering logic.',
    followUpTrap: 'Why is using `source_commit_timestamp` alone unreliable for ordering rapid same-millisecond updates?',
    keyAnswerPoints: [
      'Persist the database’s monotonic sequence position (**LSN / binlog file+pos / SCN**) alongside commit timestamp in your Bronze/Silver staging tables.',
      'In every `MERGE` / dedupe query, keep only the winning row ordered by `(source_lsn DESC)` and guard updates with `WHEN MATCHED AND src.source_lsn > tgt.source_lsn`.',
      'Wall-clock timestamps can collide across same-millisecond transactions or clock skew during failovers—only the DB log sequence guarantees true causal commit order.',
    ],
  },
  {
    category: 'CDC',
    difficulty: 'Easy',
    question:
      'A teammate suggests transforming Debezium CDC events directly in-flight into aggregated Gold marts to save S3 Bronze storage. Why do experienced DE teams push back?',
    followUpTrap: 'What breaks when you discover a calculation bug 3 weeks later in a transform-in-flight pipeline?',
    keyAnswerPoints: [
      'Always land immutable raw CDC change events (append-only, partitioned by ingestion date) into a **Bronze/staging audit layer** before applying business transforms.',
      'Raw Bronze gives full lineage, forensic debugging when OLTP data looks suspicious, and cheap replay capability into downstream tables.',
      'Without raw Bronze history, fixing a 3-week-old aggregation bug is impossible unless Kafka still retains those 3 weeks—or you re-snapshot the entire production OLTP database.',
    ],
  },
  {
    category: 'CDC',
    difficulty: 'Medium',
    question:
      'Stakeholders ask: "How do you actually *prove* our CDC-replicated lakehouse matches production Postgres?" Design a lightweight automated reconciliation check.',
    followUpTrap: 'Why do naive live row-count comparisons between OLTP and your lakehouse trigger constant false alarms?',
    keyAnswerPoints: [
      'Run scheduled reconciliation jobs comparing **PK counts, numeric column checksums/sums, and sampled anti-join diffs** (`OLTP EXCEPT Lakehouse`) between an OLTP read replica and the lakehouse target.',
      'Scope checks by bounded time windows (e.g., rows where `updated_at < now() - interval 1 hour`) so active in-flight replication lag does not taint comparisons.',
      'Comparing un-windowed live counts always mismatches during active writes because OLTP is ahead of the async CDC stream by seconds to minutes—snapshot isolation or quiet cutoff windows avoid false positives.',
    ],
  },
];

export const DE_KNOWLEDGE_ITEMS: DeKnowledgeItem[] = RAW_ITEMS.map((item, idx) => ({
  id: `DEK-${String(idx + 1).padStart(3, '0')}`,
  category: item.category,
  difficulty: item.difficulty,
  question: item.question,
  answer: item.keyAnswerPoints.join(' '),
  trap: item.followUpTrap,
  followUpTrap: item.followUpTrap,
  keyAnswerPoints: item.keyAnswerPoints,
  snippet: item.snippet,
}));

export const DE_KNOWLEDGE_CATEGORIES: DeKnowledgeItem['category'][] = [
  'Snowflake',
  'dbt',
  'Airflow',
  'Databricks',
  'AWS',
  'Azure',
  'GCP',
  'Kafka',
  'CDC',
];
