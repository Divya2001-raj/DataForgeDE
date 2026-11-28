import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const DATAOPS_SETS_1_2: McqSet[] = [
  buildMcqSet({
    id: 'mcq-dataops-01',
    setNumber: 45,
    trackId: 'dataops',
    trackSetIndex: 1,
    title: 'Airflow / Cloud Composer DAG Internals, Dynamic Task Mapping, Pools & Backfills',
    focusSummary: 'Top-level DAG parsing traps (DB queries at module scope), logical_date (`ds`) vs wall-clock `datetime.now()`, XCom memory blowups, Deferrable Operators vs blocking Sensors, Dynamic Task Mapping, Airflow Pools, and safe catchup/backfill patterns.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains how Apache Airflow / Google Cloud Composer actually schedules, parses, and runs workflows—where subtle anti-patterns silently crash Schedulers and poison backfills.',
        explanation:
          'Most Airflow outages happen not inside Spark or BigQuery, but because engineers treat DAG `.py` files like normal Python scripts! Airflow’s **DagProcessor re-parses every DAG file every ~30 seconds**; running `BigQueryClient().query(...)` or HTTP API calls at top-level module scope DDoSes your metadata DB and warehouses continuously. Meanwhile, using `datetime.today()` instead of `{{ ds }}` makes backfills non-idempotent, pushing 50 MB DataFrames into **XCom** explodes Postgres metadata storage, and synchronous polling Sensors hog Celery/GKE worker slots indefinitely.',
        keyTerms: [
          {
            term: 'DAG Parse-Time vs Task Execution-Time',
            definition: 'Code outside `execute()` / `@task` runs continuously on the **Scheduler / DagProcessor every 30s** across every DAG file! Heavy imports (`pandas`, `tensorflow`), SQL queries, and `Variable.get()` calls at top-level crush the Scheduler; put them strictly **inside task execution functions** or use Jinja `{{ var.value... }}`!',
          },
          {
            term: '`data_interval_start` / `{{ ds }}` vs Wall-Clock `datetime.now()`',
            definition: 'Airflow runs the `2026-05-10` daily DAG *after* May 10 ends (early May 11 UTC). Using **`{{ ds }}`** (`data_interval_start`) guarantees re-running `2026-05-10` six months later processes the exact May 10 partition idempotently—`datetime.now()` corrupts backfills completely!',
          },
          {
            term: 'Deferrable Operators (`Async Triggerer`) vs Blocking `poke` Sensors',
            definition: 'Standard `poke` sensors hold an entire worker slot idle while waiting 3 hours for an upstream file! **Deferrable Operators** suspend task state into a lightweight Python `asyncio` **Triggerer** process—freeing 100% of worker slots while waiting on thousands of sensors concurrently!',
          },
          {
            term: 'Dynamic Task Mapping (`.expand()`)',
            definition: 'Airflow 2.3+ native fan-out generating parallel mapped task instances **at runtime** (`process_file.expand(uri=list_gcs_files())`) without bloating DAG parse time or hardcoding loops at parse time!',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Traces how replacing top-level API calls + blocking Sensors + `XCom` payloads fixes a crashing Cloud Composer cluster.',
        title: 'Rescuing a Cloud Composer 2 Cluster Stuck on Scheduler Timeouts & Deadlocks',
        input: '120 DAGs run `requests.get(partner_api)` at module top-level to build dynamic tasks, wait using `mode="poke"` for 4 hours, and pass a `40 MB` list via XCom.',
        transformation:
          '1) Move `requests.get` inside `@task list_partners()` and fan out via **`process_partner.expand(p=list_partners())`**.\n2) Switch Sensors to **`deferrable=True` / `mode="reschedule"`**.\n3) Write the 40 MB payload to **GCS (`gs://tmp/run_id.json`)** and pass only the **100-byte GCS URI string** through XCom!\n4) Cap partner API concurrency via an **Airflow Pool (`partner_api_pool=5`)**.',
        output: 'DAG parse time drops from 45s to 0.4s, metadata DB CPU drops 85%, worker slots free up immediately, and backfills run cleanly!',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides the DataOps Airflow/Cloud Composer production ruleset.',
        steps: [
          {
            stepTitle: 'Step 1: Keep Top-Level DAG Scope Pure & Fast (`< 500 ms` parse)',
            detail: 'Never call `Variable.get()`, `SecretManager`, `BigQuery`, or import heavy ML frameworks at module top level—defer all runtime lookups inside `@task` or Jinja templates `{{ var.value.x }}`!',
          },
          {
            stepTitle: 'Step 2: Always Parameterize Queries With `{{ ds }}` / `data_interval_start`',
            detail: 'Bind partition filters and GCS prefixes strictly to Airflow’s execution interval (`{{ ds }}` / `{{ data_interval_start }}`) and write using `WRITE_TRUNCATE` / partition overwrite so retries and backfills are 100% idempotent.',
          },
          {
            stepTitle: 'Step 3: Use `deferrable=True` Sensors & Dedicated Pools for External Rate Limits',
            detail: 'Avoid worker slot deadlock on long waits with Deferrable Operators, and protect fragile Postgres/REST APIs from 200-way backfill bursts using **Airflow `pool=`** + `max_active_runs=1..3`.',
          },
          {
            stepTitle: 'Step 4: Keep XCom Tiny (`< 10 KB` Metadata/URIs Only)',
            detail: 'Store actual intermediate datasets in GCS/BigQuery/Parquet and exchange only small JSON stats or `gs://...` pointers via XCom (or custom GCS ObjectStorage XCom backend).',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Equips you to debug Scheduler slowdowns, Sensor deadlocks, `catchup=True` surprises, and XCom failures cleanly.',
        clarifyingChecks: [
          'Does `catchup=True` with an old `start_date` risk spawning 700 concurrent backfill runs on first deploy?',
          'Is the pipeline protecting an external source DB/API that breaks if 50 backfill dates run in parallel (`max_active_runs` + `pool`)?',
          'Are tasks exchanging row data via XCom instead of external object/warehouse storage?',
        ],
        baselineToOptimal:
          'Baseline loops `Variable.get()` at top level, sets `catchup=True` unbounded, blocks workers on `poke` sensors, uses `CURRENT_DATE()`, and returns full pandas DataFrames in XCom. Optimal isolates clean fast parsing, uses Deferrable Operators + Dynamic Task Mapping, bounds concurrency with Pools, and uses `{{ ds }}` + GCS URI XComs.',
        commonTraps: [
          'Deploying a brand-new DAG with `start_date=2023-01-01` and `catchup=True` -> Scheduler instantly floods workers with **1,000+ historical runs simultaneously**!',
          'Sensor deadlock: 32 workers all running `ExternalTaskSensor(mode="poke")` waiting on downstream tasks—leaving **0 free workers** to execute the tasks they are waiting for!',
          'Using `BigQueryInsertJobOperator` without `ds` partition scoping (`WRITE_TRUNCATE` on the whole table vs `table${{ ds_nodash }}`) -> wiping out 5 years of history during a 1-day backfill!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Top-Level DAG Parse-Time Database/API Anti-Pattern',
        scenarioPrompt:
          'After adding 40 new DAGs in Cloud Composer, the Airflow UI turns red with **`DagBag import timeout`** and your BigQuery/Postgres metadata DB hits 100% CPU—even when **zero DAGs are running**! Inspecting the new DAG file shows lines 1–9 below at module scope. Why did an idle DAG crash the Scheduler?',
        codeSnippet: `# Top level of dag_partner_sync.py (outside any task!)
bq = bigquery.Client()
active_tenants = [r.id for r in bq.query("SELECT id FROM meta.tenants").result()]

with DAG("partner_sync", schedule="@hourly", start_date=datetime(2026,1,1)) as dag:
    for t in active_tenants:
        PythonOperator(task_id=f"sync_{t}", ...)`,
        codeLanguage: 'python',
        options: [
          '`@hourly` schedules cannot have loops.',
          'Top-level code runs **on every Scheduler `DagProcessor` parse cycle (~every 30s)**—so BigQuery is queried continuously around the clock even when idle, stalling DAG serialization past import timeout! Replace the parse-time query with a runtime `@task` returning `active_tenants` + **Dynamic Task Mapping (`.expand()`)**!',
          '`bigquery.Client()` only works inside `BashOperator`.',
          'Airflow forbids `for` loops inside `with DAG(...)`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Every line outside an operator’s `execute()`/`@task` runs repeatedly inside Airflow’s DAG parsing loop every ~30 seconds! Moving `bq.query(...)` inside a `@task get_tenants()` and calling `.expand(tenant=get_tenants())` executes the query *only* when the DAG actually runs!',
          whyOptionsFail: [
            'Static small loops work on `@hourly` if kept pure; querying external databases at top level is the bug.',
            'Verified: Move external queries/API calls into `@task` + Dynamic Task Mapping `.expand()`.',
            '`bigquery.Client()` works fine inside `PythonOperator` / `@task` at runtime.',
            'Pure static `for` loops over hardcoded lists work fine; dynamic remote I/O at top level is what breaks parsing.',
          ],
          interviewerFollowUp:
            'Why does calling **`Variable.get("my_config")`** at module top-level cause a similar Postgres metadata DB overload—and how does Jinja `{{ var.value.my_config }}` avoid it?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Worker Slot Starvation Deadlock From `mode="poke"` Sensors',
        scenarioPrompt:
          'Your Cloud Composer worker pool has **16 total task slots**. At 02:00 UTC, 16 upstream waiting DAGs kick off `GCSObjectExistenceSensor(mode="poke", poke_interval=60, timeout=14400)`. At 02:15 UTC, the upstream ETL tasks meant to generate those GCS files stay stuck in **`queued`** forever—total deadlock! What caused the deadlock and what sensor mode cures it?',
        options: [
          'Increase `poke_interval` from 60 to 120 seconds.',
          'In default `mode="poke"`, a Sensor **hogs a worker slot continuously while sleeping**—all 16 slots are locked waiting, leaving **0 slots** for the upstream ETL tasks to ever run! Switch to **`deferrable=True`** (runs async inside the lightweight Triggerer with **0 worker slots consumed**) or `mode="reschedule"`!',
          'Set `timeout=86400` so sensors wait longer.',
          'Disable worker slots completely.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Classic Airflow Sensor Deadlock! `poke` sleeps inside the worker slot, starving sibling tasks that produce the very file it waits on. **`deferrable=True`** suspends waiting onto Airflow’s single asyncio `Triggerer` process (handling thousands of waits using near-zero RAM/slots), or `mode="reschedule"` releases the slot between checks.',
          whyOptionsFail: [
            'Sleeping 120s in `poke` mode STILL holds the worker slot locked between pokes!',
            'Verified: `deferrable=True` (async Triggerer) or `mode="reschedule"` prevents sensor worker deadlock cleanly.',
            'Waiting 24 hours makes the deadlock last 24 hours.',
            'Workers need bounded concurrency slots to avoid OOMing nodes.',
          ],
          interviewerFollowUp:
            'Even better than polling GCS with a Sensor on a fixed cron: how can **Airflow Datasets (`Dataset` URI triggers) or Eventarc -> Composer REST API** eliminate empty waiting entirely?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: '`{{ ds }}` Logical Interval vs `datetime.now()` Idempotent Backfills',
        scenarioPrompt:
          'Your daily billing aggregation DAG runs at `01:00 UTC` via `@daily` (`0 1 * * *` or `@daily`). Inside the Python task, an engineer ignores context and runs `target_date = (datetime.utcnow() - timedelta(days=1)).strftime("%Y-%m-%d")`. On May 14, an outage pauses Composer for 2 days, and you trigger a backfill for **`2026-05-12`**. What goes silently wrong?',
        codeSnippet: `@task
def aggregate_billing():
    # Bug: ignores Airflow logical interval!
    target_date = (datetime.utcnow() - timedelta(days=1)).strftime("%Y-%m-%d")
    run_bq_overwrite(f"prod.daily_bill\${target_date.replace('-','')}", target_date)`,
        codeLanguage: 'python',
        options: [
          'Airflow refuses to run backfills on Python tasks.',
          'Every single backfilled DAG run (`2026-05-12`, `2026-05-13`) computes **`target_date = 2026-05-13`** (yesterday relative to wall-clock today!)—re-writing May 13 three times while leaving May 12 empty! Always read **`ds` / `data_interval_start`** from Airflow task context (`@task def aggregate_billing(ds=None):`)!',
          '`datetime.utcnow()` runs in Pacific Time instead of UTC.',
          'BigQuery automatically rewrites Python `datetime.utcnow()` to `ds`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Airflow’s entire scheduling superpower relies on **deterministic logical time (`ds` / `data_interval_start`)** rather than wall-clock execution time! Using `datetime.utcnow()` destroys replayability, backfills, and SLA catchups silently.',
          whyOptionsFail: [
            'Airflow happily backfills Python tasks—only the script’s logic was broken.',
            'Verified: Always bind partition logic strictly to `ds` / `data_interval_start` / `data_interval_end`.',
            '`utcnow()` is UTC, yet wall-clock UTC on May 14 still fails May 12 backfills.',
            'BigQuery executes whatever literal string Python passed.',
          ],
          interviewerFollowUp:
            'Quick Airflow semantics check: for a **`@daily`** DAG running at `2026-05-11 00:00 UTC` right after May 10 finishes, what is **`{{ ds }}`** (`data_interval_start`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'XCom Metadata DB Bloat (`50 MB DataFrame` Crash)',
        scenarioPrompt:
          'A TaskFlow `@task` reads 250,000 customer rows into a pandas DataFrame and executes `return df.to_dict()` to pass data to the next `@task`. After 2 weeks of hourly runs, your **Airflow Postgres Metadata DB runs out of disk (`50 GB xcom` table)** and Scheduler queries crawl! What is XCom strictly designed for?',
        options: [
          'Set `pickle=True` on XCom so DataFrames stay forever.',
          'XCom lives inside the **central Airflow Metadata OLTP database**—it is strictly for **tiny control metadata (`< a few KB`: GCS URIs, row counts, job IDs)**! Always write large DataFrames/datasets to **Cloud Storage Parquet / BigQuery staging tables** and pass only the **`gs://...` URI string** via XCom (or enable a GCS Object Storage XCom backend)!',
          'Switch from Postgres to SQLite for bigger XComs.',
          'Disable Postgres backups.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Serializing multi-megabyte JSON/pickle payloads into the Airflow metadata DB bloats `xcom` to dozens of GB, stalls Scheduler/Webserver queries, and causes worker OOMs on `xcom_pull`. Object stores (GCS/S3) or staging tables hold data cleanly; XCom passes lightweight pointers.',
          whyOptionsFail: [
            'Pickling into Postgres still bloats the metadata DB and breaks across Python/pandas version upgrades.',
            'Verified: Store large payloads in GCS/BigQuery and pass lightweight URI pointers in XCom.',
            'SQLite doesn’t even support multi-worker concurrency and collapses even faster.',
            'Backups protect disaster recovery—deleting them invites data loss without curing `xcom` table bloat.',
          ],
          interviewerFollowUp:
            'If you pass a **`gs://bucket/tmp/{{ run_id }}/output.parquet`** path via XCom, how do you avoid accumulating stale temp files forever without breaking task retries?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Unbounded `catchup=True` Incident & Safe Backfill Throttling',
        scenarioPrompt:
          'An engineer commits a new hourly DAG with `start_date=datetime(2024, 1, 1)` and leaves Airflow’s default **`catchup=True`** (forgetting `max_active_runs`). Five minutes after CI deploys to Prod Composer, **20,000 historical DAG runs spawn simultaneously**, hammering a client’s production MySQL replica and saturating all Composer workers! How do you prevent both deploy accidents and backfill DDoS?',
        options: [
          'Set `retries=50` on all tasks.',
          'Default production DAGs to **`catchup=False`** (triggering intentional historical backfills explicitly via CLI `airflow dags backfill --reset-dagruns` or bounded dates), AND protect shared external DBs using **`max_active_runs=1..2`** + dedicated **Airflow `pool` slots** + **`depends_on_past=False`** (unless strictly sequential)!',
          'Set `start_date=datetime.now()` dynamically at module top level.',
          'Remove `schedule` completely.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Defaulting `catchup=True` with an old `start_date` is one of the classic Cloud Composer production incidents—and dynamic `start_date=datetime.now()` is ALSO a famous Airflow anti-pattern because the moving timestamp stops Airflow from ever aligning intervals! Use static `start_date`, `catchup=False` by default, `max_active_runs`, and explicit `Pools` for external DB protection.',
          whyOptionsFail: [
            '50 retries make a 20,000-run MySQL DDoS 50x worse!',
            'Verified: `catchup=False` + explicit controlled backfills + `max_active_runs` + `Pools` keeps deployments safe.',
            'Dynamic `start_date=datetime.now()` breaks Airflow’s interval scheduler so the DAG often never runs on schedule!',
            'Removing `schedule` disables automated daily/hourly execution completely.',
          ],
          interviewerFollowUp:
            'Why is **`start_date=datetime.now()`** (specifically a non-fixed moving datetime) a notorious Airflow bug?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Trigger Rules (`all_done` / `none_failed_min_one_success`) in Branching DAGs',
        scenarioPrompt:
          'You add a `BranchPythonOperator` (`branch_weekday` vs `branch_weekend`), and both branches converge onto a final shared **`send_slack_summary`** task! Every day **`send_slack_summary` gets silently `SKIPPED`**, never running once! Why did Airflow skip the downstream join task, and what `trigger_rule` fixes it?',
        codeSnippet: `# Branch returns ONLY ONE path ("weekday_task" OR "weekend_task"):
branch >> [weekday_task, weekend_task] >> send_slack_summary`,
        codeLanguage: 'python',
        options: [
          '`BranchPythonOperator` only supports `BashOperator`.',
          'Airflow’s default `trigger_rule` is **`all_success`**—when one branch runs and the other is marked **`skipped`**, Airflow propagates `skipped` downstream if *any* parent is skipped! Set `trigger_rule="none_failed_min_one_success"` on **`send_slack_summary`**!',
          'Set `trigger_rule="all_failed"`.',
          'Duplicate `send_slack_summary` twice, once per branch, with identical `task_id`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In Airflow, **`skipped` cascades** under the default `all_success` rule! Setting `trigger_rule="none_failed_min_one_success"` tells the join task: *"Wait for branches to settle; as long as nothing failed/upstream_failed and at least one branch succeeded, run now!"*',
          whyOptionsFail: [
            '`BranchPythonOperator` branches cleanly to any operator type.',
            'Verified: `trigger_rule="none_failed_min_one_success"` is the exact canonical rule for converging Airflow branches.',
            '`all_failed` would only run on outages, never on healthy runs.',
            'Duplicate `task_id` inside the same DAG throws `AirflowDuplicateIdException`.',
          ],
          interviewerFollowUp:
            'Suppose instead you have a **cleanup / release lock** task at the end of a DAG that MUST run whether upstream succeeded OR failed—which `trigger_rule` do you choose?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dynamic Task Mapping Limits (`max_map_length`) & Batch Chunking',
        scenarioPrompt:
          'You use Dynamic Task Mapping (`process_row.expand(row=rows)`) across **18,000 files** arriving in GCS. Submitting 18,000 tiny individual Airflow tasks crashes your task queue with `UnmappableXComLengthPushed` (default `max_map_length = 1024`) and spends 40 minutes just on Kubernetes pod startup overhead! How do you scale `.expand()` cleanly?',
        options: [
          'Raise `max_map_length = 1000000` and spawn 18,000 Kubernetes pods.',
          '**Chunk/Batch the input list inside the upstream `@task`** into ~**50–100 balanced work batches** (`chunks = [files[i:i+200] for i in range(0, len(files), 200)]`) before calling `.expand(batch=chunks)` (and limit concurrency with `max_active_tis_per_dag`)!',
          'Run all 18,000 sequentially on a single `while` loop if each takes 1 minute (300 hours!).',
          'Disable XCom.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Airflow orchestrates coarse workflow tasks (~10–200 mapped tasks), NOT micro-RPC loops over 18,000 tiny items! Chunking 18,000 files into ~90 batches of 200 amortizes task scheduling/container overhead by 200x while preserving awesome parallel fan-out!',
          whyOptionsFail: [
            'Spawning 18,000 pods/worker tasks crushes the Airflow Scheduler, metadata DB, and GKE cluster.',
            'Verified: Chunking items into ~50–100 batches before `.expand()` preserves high parallelism with minimal scheduler overhead.',
            'Sequential execution takes 300 hours instead of parallel minutes.',
            'Dynamic Task Mapping explicitly depends on XCom to pass mapped inputs.',
          ],
          interviewerFollowUp:
            'And when should you stop using Airflow `.expand()` altogether and instead launch **1 single `Dataflow` / `Dataproc` Spark job**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Airflow `Dataset` (Data-Aware Scheduling) Eliminating Race Conditions Across DAGs',
        scenarioPrompt:
          'DAG A (ingestion) finishes at unpredictable times between 01:15 and 04:40 UTC. Downstream DAG B (gold modeling) is scheduled statically on cron `0 3 * * *` (`03:00 UTC`). Twice a week DAG A finishes at 03:45 UTC—so DAG B runs at 03:00 on **yesterday’s empty/stale partition**! How does Airflow 2.4+ solve cross-DAG timing natively without polling Sensors?',
        options: [
          'Move DAG B’s cron blindly to `0 11 * * *` and waste 8 hours of freshness.',
          'Use **Airflow Data-Aware Scheduling (`Dataset("bigquery://proj.raw.orders")`)**: DAG A’s final task declares `outlets=[raw_orders_dataset]`, and DAG B sets **`schedule=[raw_orders_dataset]`**—triggering DAG B automatically the instant DAG A succeeds (even if multiple upstream datasets must ALL update first)!',
          'Merge every team’s 90 tasks into one giant monolithic 3,000-line DAG file.',
          'Poll BigQuery every 5 seconds with `BashOperator`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '**Airflow Datasets** decouple Producer DAGs from Consumer DAGs cleanly: Consumers trigger automatically upon `Dataset` asset emission (including AND/OR multi-dataset dependencies in Airflow 2.9+) with zero wasted worker polling slots and zero brittle cron guessing!',
          whyOptionsFail: [
            'Guessing 11:00 UTC still fails if DAG A finishes at 11:15 AND sacrifices 7 hours of SLA on normal days.',
            'Verified: Airflow `Dataset` outlets & schedules provide clean event-driven cross-DAG dependency orchestration.',
            'Monolithic 90-task DAGs ruin team ownership, independent retries, and blast-radius isolation.',
            '5-second polling burns BigQuery queries and worker slots constantly.',
          ],
          interviewerFollowUp:
            'Wait: what happens with **Airflow `Dataset` triggers** if DAG A runs twice before DAG B finishes—does DAG B queue two runs or coalesce, and what if DAG A skips an update?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Avoiding `KubernetesPodOperator` / Heavy Compute Inside Composer Workers',
        scenarioPrompt:
          'A junior engineer writes a `@task` using `pandas` and `scikit-learn` directly inside a Cloud Composer Celery/GKE Worker (`4 GB RAM`). Yesterday a larger daily CSV pushed RAM to 6 GB, **OOM-killing the entire Composer worker pod** and taking down 5 unrelated DAG tasks running on that same worker! What execution boundary prevents noisy-neighbor OOMs?',
        options: [
          'Give every Composer worker 256 GB RAM permanently 24/7.',
          'Keep Composer Workers strictly as **thin control-plane orchestrators**: offload heavy Python/ML/Spark transformations to isolated ephemeral runtimes like **`KubernetesPodOperator` / `CloudRunExecuteJobOperator` / `Dataproc` / `BigQueryInsertJobOperator`** with explicit per-job memory limits!',
          'Add `gc.collect()` every 10 lines inside the Composer worker.',
          'Run `sys.exit(0)` on MemoryError.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Airflow is an **orchestrator**, not a data-processing compute engine! Running heavy memory-bound transforms directly inside shared Composer worker pods risks cascading OOM crashes for co-scheduled tasks and creates dependency hell (`numpy`/`pyarrow` conflicts). Delegating heavy work to isolated containers (`KubernetesPodOperator`/`Cloud Run Jobs`/`Dataproc`/`BigQuery`) keeps Composer lightweight and multi-tenant safe!',
          whyOptionsFail: [
            'Running idle 256 GB workers 24/7 wastes massive cloud spend for 20-minute daily peaks.',
            'Verified: Keep Airflow as a thin orchestrator; isolate heavy compute in `KubernetesPodOperator` / `Cloud Run` / `BigQuery` / `Dataproc`.',
            '`gc.collect()` cannot shrink an active 6 GB pandas DataFrame.',
            'Exiting 0 on MemoryError silently marks failed data jobs as green!',
          ],
          interviewerFollowUp:
            'What extra benefit do **`KubernetesPodOperator`** or **`CloudRunExecuteJobOperator`** bring regarding **Python library conflicts** across 15 data science teams?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Airflow `Pool` Protecting Constrained Source Databases During Parallel Runs',
        scenarioPrompt:
          'You have **25 independent Postgres ingestion DAGs** scheduled at `00:00 UTC` hitting the same read-replica OLTP database (max 15 connections allowed). Every midnight at 00:01 UTC, 20 DAGs fire simultaneously, **exhausting Postgres `max_connections`** and failing half the extracts! What built-in Airflow primitive caps concurrency across multiple separate DAGs cleanly?',
        options: [
          'Set `max_active_runs=1` inside each DAG (still 25 concurrent DAGs!).',
          'Create a shared **Airflow Pool** (e.g., `oltp_replica_pool` with `slots=6`) and assign `pool="oltp_replica_pool"` on every Postgres extract task across all 25 DAGs—forcing Airflow to run at most 6 concurrent extractions globally while queuing the rest cleanly!',
          'Sleep random `0..600` seconds manually at the top of each task.',
          'Merge all 25 DAGs into one serial chain taking 6 hours.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`max_active_runs` only limits runs *within* one DAG—25 separate DAGs still hit Postgres 25 times simultaneously! A shared **Airflow `Pool`** enforces a global semaphore across *all* DAGs and backfills sharing that resource (`pool_slots` can even weight extra-heavy tables at 2–3 slots).',
          whyOptionsFail: [
            '`max_active_runs=1` per DAG still allows 25 different DAGs to run 25 parallel connections simultaneously!',
            'Verified: Shared Airflow `Pools` throttle cross-DAG concurrency against fragile upstream databases.',
            'Random `sleep()` still collides probabilistically AND wastes worker slots while sleeping.',
            'A giant serial chain breaks isolation and stretches runtime needlessly when 6 parallel connections are totally safe.',
          ],
          interviewerFollowUp:
            'If one urgent Tier-1 billing DAG must jump ahead of 20 low-priority analytics extracts waiting in `oltp_replica_pool`, what task parameter controls queue ordering?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Task-Level vs DAG-Level Idempotency & `execution_timeout` Zombification',
        scenarioPrompt:
          'A Spark-submit task hangs indefinitely because an external YARN/Dataproc callback stalled—sitting in **`running`** state for 18 hours, blocking tomorrow’s `depends_on_past=True` run and never firing your failure PagerDuty alert! Which two Airflow parameters stop zombie hangs and guarantee bounded SLA alerting?',
        options: [
          'Increase `scheduler_heartbeat_sec` to 1 hour.',
          'Configure an explicit **`execution_timeout=timedelta(minutes=45)`** on tasks (killing hung tasks cleanly so `on_failure_callback` / retries fire!) AND **`sla=timedelta(hours=1)` / DagRun `dagrun_timeout`** for end-to-end SLA breach detection!',
          'Set `retries=0`.',
          'Use `depends_on_past=True` on every single task.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Without `execution_timeout`, a hung socket or stalled driver leaves Airflow waiting forever—zero failure alerts, zero retries, and total pipeline backup! Setting realistic per-task `execution_timeout` + `dagrun_timeout` guarantees runaway hangs fail fast, trigger retries, and page on-call!',
          whyOptionsFail: [
            'Slowing scheduler heartbeats delays detection even worse.',
            'Verified: Explicit `execution_timeout` + `dagrun_timeout` prevents zombie hangs and surfaces SLA misses immediately.',
            '`retries=0` never kills an actively hung task.',
            'Global `depends_on_past=True` actually worsens pileups when one day hangs!',
          ],
          interviewerFollowUp:
            'Why should you be careful enabling **`depends_on_past=True`** unless a task mathematically reads yesterday’s cumulative state?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Dynamic SQL / Command Injection via Unvalidated Airflow Params (`dag_run.conf`)',
        scenarioPrompt:
          'An operator lets analysts trigger manual ad-hoc runs passing `{"table_name": "orders"}` into `dag_run.conf`, interpolated directly into `BashOperator(bash_command="bq query --nouse_legacy_sql \'SELECT COUNT(*) FROM prod.{{ dag_run.conf[\'table\'] }}\'")`. Why does security flag this DAG as Critical-severity?',
        options: [
          'Airflow forbids `dag_run.conf`.',
          '**Shell / SQL Command Injection**: an attacker or typo passing `table: "orders; rm -rf /"` inside `dag_run.conf` injects arbitrary bash commands into the Composer worker container! Validate inputs strictly against an **explicit regex/allowlist**, pass parameters via **BigQuery parameterized queries / `env` vars**, and avoid raw Jinja shell interpolation!',
          '`BashOperator` doesn’t support single quotes.',
          '`bq query` cannot count rows.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Direct string interpolation of `dag_run.conf` into `BashOperator` or unparameterized SQL allows arbitrary shell/SQL execution on Composer workers! Strict allowlist validation (`^[a-z0-9_]+$`) + passing dynamic strings through `env={...}` or native typed operators eliminates injection completely.',
          whyOptionsFail: [
            '`dag_run.conf` is standard Airflow functionality when safely validated.',
            'Verified: Allowlist validation + passing inputs via `env`/parameterized APIs prevents `dag_run.conf` shell/SQL injection.',
            'Quotes aren’t the vulnerability—arbitrary command concatenation is.',
            '`bq query` runs `COUNT(*)` fine.',
          ],
          interviewerFollowUp:
            'In Airflow `BashOperator`, why does passing `env={"TARGET_TABLE": "..."}` help—and why must you STILL validate `TARGET_TABLE` before passing it to SQL?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Testing & CI/CD Validation for Airflow DAGs (`DagBag` Import Test)',
        scenarioPrompt:
          'A developer pushes a quick DAG edit with a typo (`improt datetime`) or duplicate `task_id` straight to `main`. Cloud Composer syncs GCS `dags/` and breaks production DAG parsing for all analysts! What fast 5-second CI test catches 90% of broken DAG commits before merge?',
        options: [
          'Wait for Prod Composer UI to turn red.',
          'Run a **`pytest` `DagBag` validation check** in GitHub Actions/Cloud Build verifying **`len(dagbag.import_errors) == 0`**, cycle detection (`test_cycle`), valid owners/retries/timeouts (`default_args` policy checks), and unit tests on pure Python transform helpers!',
          'Check only `.py` file extensions exist.',
          'Restart the Cloud Composer environment on every PR.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Instantiating `DagBag(dag_folder="dags/", include_examples=False)` in CI takes ~2 seconds and catches syntax typos, missing imports, duplicate `task_id`s, cyclic graphs (`A >> B >> A`), and missing organizational policy tags (`owner`, `retries`, `catchup=False`) *before* touching Prod!',
          whyOptionsFail: [
            'Catching broken syntax in Prod halts scheduled ETL runs.',
            'Verified: `pytest` `DagBag` import/cycle/policy assertions catch DAG breaks pre-merge in seconds.',
            'File extensions don’t catch syntax or graph cycle bugs.',
            'Restarting Prod Composer takes 15+ minutes and still deploys broken syntax.',
          ],
          interviewerFollowUp:
            'When running `DagBag` in CI without live Prod Cloud connections, how do you mock `Airflow Variables` / `Connections` cleanly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'DAG Parse Bloat From Generating 500 Identical Single-Table DAGs Manually',
        scenarioPrompt:
          'Your company ingests **400 Salesforce/Zendesk tables** with identical extract-load-transform patterns. Someone copy-pastes **400 separate `.py` DAG files**, making Git reviews unreadable and blowing Scheduler directory scan times past 60s! What cleaner Airflow pattern manages 400 standardized pipelines?',
        options: [
          'Combine all 400 tables into 1 task sleeping sequentially.',
          'Use a **YAML-Driven DAG Factory (or Single Parameterized Multi-Table Ingestion DAG / TaskGroup `.expand()`)** backed by lightweight config metadata—giving clean DRY Git diffs, uniform SLAs/retries, and fast parsing (or grouping low-volume tables into scheduled batched jobs rather than 400 empty DAGs)!',
          'Buy 40 separate Cloud Composer environments.',
          'Store Python DAG code inside BigQuery strings and `exec()` it.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '400 copy-pasted `.py` files invite drift and slow `DagProcessor` imports. A clean config-driven **DAG Factory** (YAML configs generating lightweight DAGs cleanly, or grouping identical tables into Dynamic Task Groups inside logical domain DAGs) gives instant standardized retries, SLAs, and clean PR diffs!',
          whyOptionsFail: [
            'One sequential task loses table-level retries and stretches runtime.',
            'Verified: Config-driven DAG Factory or Domain Dynamic Task Mapping keeps 400-table ingestion clean and fast.',
            '40 Composer environments cost ~$20,000+/month needlessly.',
            'Calling `exec()` on BigQuery strings is an insecure maintenance nightmare.',
          ],
          interviewerFollowUp:
            'When building a YAML-driven DAG factory creating 400 DAGs, what **parse-time bottleneck** must you avoid inside the factory generator loop?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Handling `ShortCircuitOperator` Downstream Branch Pitfall',
        scenarioPrompt:
          'Your DAG structure is: `check_if_new_data (ShortCircuitOperator) >> load_staging >> build_mart >> [send_alert_if_empty]` where `send_alert_if_empty` has `trigger_rule="all_done"`. Today `check_if_new_data` returns `False` (`skip`)—and to everyone’s shock, **`send_alert_if_empty` ALSO got skipped** despite `trigger_rule="all_done"`! Why?',
        options: [
          '`all_done` means skip everything.',
          'By default, `ShortCircuitOperator` has **`ignore_downstream_trigger_rules=True`**—meaning returning `False` immediately marks **EVERY** transitive downstream task `skipped`, overriding `trigger_rule="all_done"`! Set **`ignore_downstream_trigger_rules=False`** (or use `BranchPythonOperator`) whenever downstream cleanup/notification nodes depend on `trigger_rule`!',
          'Return `None` instead of `False`.',
          'Switch `trigger_rule="always"`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A super subtle real Airflow gotcha! `ShortCircuitOperator` defaults to `ignore_downstream_trigger_rules=True`, forcefully skipping the entire downstream subgraph even across `all_done` / `none_failed` tasks! Setting `ignore_downstream_trigger_rules=False` lets Airflow honor downstream `trigger_rule` semantics properly.',
          whyOptionsFail: [
            '`all_done` normally runs regardless of upstream skipped/failed/success states—unless overridden by `ignore_downstream_trigger_rules=True`.',
            'Verified: Setting `ignore_downstream_trigger_rules=False` lets downstream cleanup/notify trigger rules behave accurately.',
            '`None` evaluates falsy (`bool(None) == False`), triggering the exact same skip behavior!',
            'Airflow’s valid trigger rule is `all_done`, not `always` (`always` exists only in some newer aliases/custom operators, and still gets overridden by `ignore_downstream_trigger_rules=True`!).',
          ],
          interviewerFollowUp:
            'Compare `ShortCircuitOperator(ignore_downstream_trigger_rules=False)` vs `BranchPythonOperator`—when is each cleaner to read?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Idempotent Retries With `retries` + `retry_exponential_backoff=True`',
        scenarioPrompt:
          'A Cloud Composer task calls an external REST API that occasionally returns `503 Service Unavailable` during 2-minute deploy windows. With `retries=3` and `retry_delay=timedelta(seconds=10)`, all 3 retries exhaust in 30 seconds inside the 2-minute blip and fail! What cleaner retry config rides out transient partner windows without hammering?',
        options: [
          'Set `retries=500` with `retry_delay=timedelta(seconds=1)`.',
          'Enable **`retry_exponential_backoff=True`** with `retries=4`, `retry_delay=timedelta(minutes=1)`, and `max_retry_delay=timedelta(minutes=15)`—automatically spacing retries (`1m -> 2m -> 4m -> 8m`) past the 2-minute outage without overloading the API!',
          'Catch all exceptions with `pass` so the task always turns green.',
          'Restart the whole Composer cluster on `503`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Exponential backoff (`1m, 2m, 4m, 8m`) gives transient partner outages time to recover without flooding a struggling endpoint with constant 10s retries!',
          whyOptionsFail: [
            '500 retries at 1s interval DDoSes the recovering API and fails within 8 minutes anyway.',
            'Verified: `retry_exponential_backoff=True` + capped `max_retry_delay` cleanly absorbs short transient outages.',
            'Swallowing `503` silently drops daily data while turning the DAG falsely green!',
            'Restarting Composer breaks every running DAG needlessly.',
          ],
          interviewerFollowUp:
            'Why must **exponential backoff retries** ONLY be combined with **idempotent** task writes (never `WRITE_APPEND` without deduplication)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Airflow `TaskGroup` vs Legacy `SubDagOperator` (Deadlocks)',
        scenarioPrompt:
          'Inheriting a legacy Airflow 1.x codebase migrated to Cloud Composer 2, you see `SubDagOperator` wrapping 20 BigQuery tasks—and whenever 4 DAGs run concurrently, **Composer deadlocks completely**! Why was `SubDagOperator` deprecated and removed, and what modern Airflow construct replaces it cleanly?',
        options: [
          'Replace `SubDagOperator` with nested `BashOperator("airflow dags trigger")`.',
          '`SubDagOperator` runs its own internal mini-executor consuming a parent worker slot while waiting on child tasks inside the same pool—causing frequent **scheduler deadlocks**! Replace it with **`TaskGroup` (`with TaskGroup("silver_layer"):`)**, which groups tasks visually in the UI with zero extra scheduling overhead!',
          'Double `SubDagOperator` depth.',
          'Move sub-tasks outside the DAG into a cron job on your laptop.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`SubDagOperator` was notorious for deadlocking worker pools because the parent operator held a slot while spawning internal sub-tasks. `TaskGroup` is purely a zero-overhead UI/namespace grouping—tasks schedule directly on the native Celery/Kubernetes executor with full parallelism and Dynamic Task Mapping support!',
          whyOptionsFail: [
            'Shelling out `airflow dags trigger` breaks lineage, retries, and atomic run tracking.',
            'Verified: `TaskGroup` cleanly replaces legacy `SubDagOperator` with zero deadlock risk.',
            'Nesting SubDags worsens worker slot deadlocks exponentially.',
            'Laptop cron jobs lack observability and reliability.',
          ],
          interviewerFollowUp:
            'How do `TaskGroup`s interact cleanly with **Dynamic Task Mapping (`@task_group` + `.expand()`)** for per-region ETL?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Secrets Management (`Secret Manager Backend` vs Hardcoded Passwords / Plain Variables)',
        scenarioPrompt:
          'Looking at `Admin -> Variables` in the Airflow Web UI, you spot `stripe_live_api_key` and `prod_db_password` stored in plain-text visible to every analyst with UI read access (or committed inside `dag.py`)! How does Cloud Composer / Airflow protect sensitive credentials cleanly?',
        options: [
          'Base64-encode passwords inside `dag.py` comments.',
          'Configure Airflow’s **Alternative Secrets Backend (`CloudSecretManagerBackend`)** and store secrets in **GCP Secret Manager** (or encrypted **Airflow Connections** naming variables with `_secret`/`_password` so Airflow masks logs automatically)—never committing secrets to Git or plain UI Variables!',
          'Rename the variable to `not_a_secret_key`.',
          'Delete the Airflow UI completely.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Integrating **GCP Secret Manager (`CloudSecretManagerBackend`)** keeps credentials encrypted with IAM audit logs outside Git and out of general UI views—plus Airflow automatically masks values read via Connections or secret-named Variables (`*_secret`, `*_password`, `*_api_key`) in task logs!',
          whyOptionsFail: [
            'Base64 in Git is plain-text readable to anyone with repo access.',
            'Verified: `CloudSecretManagerBackend` + Airflow Connections protect credentials with IAM and log masking.',
            'Renaming bypasses log masking and still leaks credentials in plain text!',
            'Removing the Web UI leaves credentials exposed in metadata DB / Git.',
          ],
          interviewerFollowUp:
            'Why does Airflow automatically mask Variable values in logs when named `stripe_api_key` vs NOT masking them if you name the Variable `stripe_token_val` unless configured?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Atomic Swap / Stage-Check-Publish Pattern (`WAP`) in Airflow Pipelines',
        scenarioPrompt:
          'Your Airflow DAG truncates and reloads `prod.revenue_summary` at 02:00 UTC, then runs a data-quality check task (`assert_no_null_revenue`) at 02:05 UTC. Yesterday `assert_no_null_revenue` caught a $0 bug and failed—**yet the Looker CEO dashboard STILL showed $0 revenue all morning** because `prod.revenue_summary` was already overwritten before the check ran! What orchestration pattern fixes this?',
        options: [
          'Move `assert_no_null_revenue` before `load` (checking yesterday’s old data instead of today’s!).',
          'Implement **Write-Audit-Publish (`WAP`)**: write and overwrite into a **staging table/partition (`stg.revenue_summary`)**, run **all quality assertions on staging FIRST**, and ONLY promote/publish into **`prod.revenue_summary`** (via atomic partition copy / BigQuery table clone / view swap) AFTER every check passes!',
          'Delete the quality check task.',
          'Send a Slack apology at 08:00 AM.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Checking quality *after* overwriting production leaves broken data exposed to dashboards whenever checks fail! **Write-Audit-Publish (WAP)** isolates unverified rows in Staging/Iceberg branch, blocks bad data before Publish, and guarantees Prod dashboards NEVER see failed runs.',
          whyOptionsFail: [
            'Checking before load tests stale yesterday data, missing today’s broken rows completely!',
            'Verified: Write-Audit-Publish (`stg` -> `audit assertions` -> `atomic prod swap`) keeps broken runs out of executive BI.',
            'Deleting checks blinds you to data corruption completely.',
            'Slack apologies don’t restore clean dashboards.',
          ],
          interviewerFollowUp:
            'How does **BigQuery `EXPORT` / `COPY` (or `CREATE OR REPLACE TABLE prod AS SELECT * FROM stg`)** or **Iceberg Branches** make the Publish step fast and atomic?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Separating Lightweight Data Quality Alerts vs Blocking Failures (`Warning` vs `Error`)',
        scenarioPrompt:
          'A DAG has 15 data-quality checks. One low-impact check (`check_new_ios_app_version_present`) triggers a hard failure because Apple delayed an app rollout, **blocking 12 downstream Finance & Billing tables from updating** for 6 hours! How should DataOps classify data quality gates?',
        options: [
          'Make all 15 checks non-blocking warnings so bad Finance numbers publish silently.',
          'Enforce **Two-Tier Severity Gates (`Error/Block` vs `Warn/Alert`)**: **blocking gates** (`PK unique`, `revenue non-negative`, `schema/SLA integrity`) halt Publish immediately, while **informational anomaly checks** emit Slack/PagerDuty warnings (`severity="warn"`) without halting critical Finance downstream SLAs!',
          'Remove all 15 checks.',
          'Run quality checks once per quarter manually.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Binary all-or-nothing blocking turns minor non-breaking anomalies into self-inflicted Tier-1 outages! Separating **Hard Correctness Contracts (`severity="error"` -> halt WAP publish)** from **Soft Statistical Warnings (`severity="warn"` -> alert owner & continue)** keeps pipelines resilient and trusted.',
          whyOptionsFail: [
            'Making PK/revenue checks non-blocking publishes corrupted Finance metrics to dashboards.',
            'Verified: Two-tier Error (halt publish) vs Warn (alert & continue) gates balance reliability and safety.',
            'Removing checks guarantees silent corruption.',
            'Quarterly manual checks catch breaks months too late.',
          ],
          interviewerFollowUp:
            'How does **dbt** support this exact two-tier pattern natively (`severity: warn` vs `error`, `error_if: ">10"`, `warn_if: ">0"`)?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-dataops-02',
    setNumber: 46,
    trackId: 'dataops',
    trackSetIndex: 2,
    title: 'dbt Incremental Models (`insert_overwrite` vs `merge`), Snapshots & Slim CI Contracts',
    focusSummary: 'dbt incremental cost disasters (missing partition filter on `this`), `insert_overwrite` vs `merge` strategies, `is_incremental()` first-run/full-refresh pitfalls, `on_schema_change`, dbt Snapshots (SCD Type 2), Model Contracts, and Slim CI (`state:modified+`).',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Teaches how dbt transforms raw cloud warehouse data at petabyte scale without burning $10,000/month on runaway `MERGE` full-table scans.',
        explanation:
          'Many teams adopt dbt incremental models expecting 90% BigQuery/Snowflake savings—yet accidentally write `WHERE event_ts >= (SELECT MAX(event_ts) FROM {{ this }})` inside a **`merge`** model without pruning the **target table partitions**! BigQuery scans the **entire 5-TB target table** every single hour just to match 10 minutes of new rows! Mastering **`insert_overwrite` (`partitions = [...]`)**, **bounded `merge_update_columns` / `incremental_predicates`**, **dbt Snapshots (`check` vs `timestamp` SCD2)**, **Model Contracts**, and **Slim CI (`state:modified+`)** is essential for Senior DataOps interviews.',
        keyTerms: [
          {
            term: '`insert_overwrite` vs `merge` (BigQuery Incremental Strategy)',
            definition: '**`merge`** matches `unique_key` across rows—scanning the *entire target table* unless bounded by `incremental_predicates` or static `partitions`! **`insert_overwrite`** atomically replaces ONLY affected **date partitions** (`PARTITION BY DATE(...)`), scanning just the 1–3 reprocessed days at a fraction of the cost!',
          },
          {
            term: '`dbt snapshot` (SCD Type 2 History)',
            definition: 'Automated Change Data Capture tracking inside dbt that creates **`dbt_valid_from`**, **`dbt_valid_to`**, and **`dbt_scd_id`** columns from mutable source tables using `strategy="timestamp"` (`updated_at`) or `strategy="check"` (column hash comparison), including `invalidate_hard_deletes=True`!',
          },
          {
            term: 'dbt Model Contracts & Versions',
            definition: 'Enforcing strict column names, data types, and `not_null` constraints **at table build time** (`contract: {enforced: true}`)—preventing downstream dashboard breaks from silent upstream type changes, backed by multi-version (`_v1`, `_v2`) deprecation windows.',
          },
          {
            term: 'dbt Slim CI (`--select state:modified+ --defer`)',
            definition: 'Comparing a Pull Request’s `manifest.json` against Production’s `manifest.json` so CI builds and tests **ONLY changed models + direct downstream children**, deferring unchanged upstream parents straight to Prod tables—cutting 90-minute full CI runs down to 2 minutes!',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows the exact SQL/config fix that cut a BigQuery dbt incremental job from 4.8 TB/run ($30/hr) down to 12 GB/run ($0.07/hr).',
        title: 'Fixing a $21,000/Month BigQuery `MERGE` Incremental Scan Disaster',
        input: '12 TB `fact_clickstream` partitioned by `event_date` runs hourly in dbt using `incremental_strategy="merge"`, `unique_key="event_id"`, and `WHERE event_ts >= (SELECT MAX(event_ts) FROM {{ this }})`.',
        transformation:
          '1) Even with `WHERE` on the source query, dbt’s generated `MERGE INTO {{ this }}` compares `DBT_INTERNAL_DEST.event_id = DBT_INTERNAL_SOURCE.event_id` across **all 12 TB of target partitions**!\n2) Switch to **`incremental_strategy="insert_overwrite"`** with `partition_by={"field": "event_date", "data_type": "date"}` and dynamic/lookback **`partitions`** (or add **`incremental_predicates=["DBT_INTERNAL_DEST.event_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 3 DAY)"]`** on `merge`)!',
        output: 'Target scan drops from **4.8 TB -> 12 GB per hourly run (400x cost reduction!)**, and re-running any day cleanly deduplicates within those 3 days idempotently.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives the production dbt engineering checklist for scale, testing, and CI/CD.',
        steps: [
          {
            stepTitle: 'Step 1: Always Bound BOTH Source Lookback AND Target Partition Pruning',
            detail: 'Filter `{% if is_incremental() %}` with a **late-data lookback window** (e.g., `>= DATE_SUB(_dbt_max_partition, INTERVAL 3 DAY)`) AND configure `insert_overwrite` or `incremental_predicates` so target scans stay bounded!',
          },
          {
            stepTitle: 'Step 2: Configure `on_schema_change="append_new_columns"` (or `sync_all_columns`) Deliberately',
            detail: 'Default `on_schema_change="ignore"` silently drops newly added columns on incremental runs until someone remembers `--full-refresh`! Choose explicit schema evolution behavior.',
          },
          {
            stepTitle: 'Step 3: Guard Public / Mart Models With `contract: {enforced: true}` + `unit_tests`',
            detail: 'Add dbt `unit_tests` (mocked inline rows testing SQL edge cases without scanning TB tables!) and Model Contracts on Tier-1 downstream datasets.',
          },
          {
            stepTitle: 'Step 4: Run Slim CI (`state:modified+ --defer`) Into Ephemeral PR Schemas With TTL Cleanup',
            detail: 'Never build 10 TB full-refreshes per PR—use `--defer --state prod_manifest/` into `dbt_ci_pr_123` (with BigQuery schema expiration) and drop schema cleanly on PR merge.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Arms you for dbt architecture, incremental cost optimization, snapshot edge-case, and CI/CD questions.',
        clarifyingChecks: [
          'Do late-arriving rows mutate arbitrarily old partitions (needing `merge` + partition pruning) or stay within a fixed 3-day lookback (`insert_overwrite`)?',
          'Is the upstream table mutable without `updated_at` (`strategy="check"`) or does it have a reliable monotonic `updated_at` (`strategy="timestamp"`)?',
          'Can `{{ this }}` inside `is_incremental()` trigger a **full table scan** on a partitioned BigQuery table unless `_dbt_max_partition` is used?',
        ],
        baselineToOptimal:
          'Baseline uses `table` full rebuilds or unpruned `merge` with `SELECT MAX(ts) FROM {{ this }}`, `on_schema_change="ignore"`, and full-warehouse CI builds. Optimal uses `_dbt_max_partition` + `insert_overwrite` (or bounded `incremental_predicates`), explicit schema contracts, `dbt unit_tests`, and Slim CI (`state:modified+ --defer`).',
        commonTraps: [
          'Writing `WHERE event_date >= (SELECT MAX(event_date) FROM {{ this }})` in BigQuery -> `MAX()` subquery on `{{ this }}` is dynamic, so BigQuery CANNOT statically prune source partitions and **scans the whole target table**! Use **`_dbt_max_partition`** (BigQuery injected variable) instead!',
          'Using `dbt snapshot` on a source table that **hard-deletes rows** without setting `invalidate_hard_deletes=True` -> deleted customers stay marked active (`dbt_valid_to IS NULL`) forever!',
          'Setting `materialized="ephemeral"` on a giant model referenced 6 times downstream -> compiles the expensive CTE 6 separate times inside the query!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Hard',
        conceptTag: 'BigQuery `MERGE` Scanning Entire Target Table Without `incremental_predicates`',
        scenarioPrompt:
          'Your 15 TB `fact_orders` dbt incremental model uses `incremental_strategy="merge"` with `unique_key="order_id"` and `partition_by={"field": "order_date", "data_type": "date"}`. Even though `{% if is_incremental() %}` filters the source to the last 2 days, BigQuery bills **15 TB per run**! Why is `MERGE` scanning all 15 TB, and how do you cut scans 99%?',
        codeSnippet: `{{ config(
    materialized='incremental',
    incremental_strategy='merge',
    unique_key='order_id',
    partition_by={'field': 'order_date', 'data_type': 'date'}
) }}
SELECT * FROM {{ ref('stg_orders') }}
{% if is_incremental() %}
  WHERE order_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 2 DAY)
{% endif %}`,
        codeLanguage: 'sql',
        options: [
          'BigQuery `MERGE` cannot run on partitioned tables.',
          'Your `WHERE` only pruned the **source (`stg_orders`)**! dbt’s generated `MERGE INTO {{ this }}` checks `DEST.order_id = SRC.order_id` across **every historical partition in `{{ this }}` (15 TB)**! Add **`incremental_predicates=["DBT_INTERNAL_DEST.order_date >= DATE_SUB(CURRENT_DATE(), INTERVAL 2 DAY)"]`** (or switch to **`incremental_strategy="insert_overwrite"`**)!',
          'Remove `unique_key` while keeping `merge`.',
          'Wrap the query in `SELECT DISTINCT *`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In `MERGE`, pruning the source query alone does NOT tell BigQuery which partitions of the **destination table** can possibly contain matching `order_id`s! Adding `incremental_predicates` injects a static destination-partition filter straight into the `MERGE ... ON` clause—or `insert_overwrite` replaces only the affected partitions directly!',
          whyOptionsFail: [
            'BigQuery `MERGE` prunes destination partitions effortlessly *when* given an explicit `DBT_INTERNAL_DEST` partition predicate.',
            'Verified: `incremental_predicates` on destination partitions (or `insert_overwrite`) stops full 15 TB target scans.',
            'Removing `unique_key` turns `merge` into blind `INSERT` duplicating rows on every 2-day lookback!',
            '`SELECT DISTINCT` only deduplicates source rows; `MERGE` still scans all 15 TB of destination.',
          ],
          interviewerFollowUp:
            'When late updates CAN touch **random historical partitions** from 6 months ago (e.g., chargebacks), why is **dynamic `insert_overwrite` (using `partitions` or dynamic merge)** preferred over a hardcoded 2-day `incremental_predicates`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: '`_dbt_max_partition` vs `(SELECT MAX(dt) FROM {{ this }})` Partition Pruning Trap',
        scenarioPrompt:
          'Even after switching to `insert_overwrite`, you inspect BigQuery Job Info and notice `SELECT MAX(event_date) FROM {{ this }}` inside `is_incremental()` STILL causes a multi-terabyte scan! Why does `(SELECT MAX(event_date) FROM {{ this }})` fail static partition pruning in BigQuery, and what dbt-bigquery variable fixes it for $0?',
        codeSnippet: `{% if is_incremental() %}
  -- Still scans huge bytes in BigQuery!
  WHERE event_date >= (SELECT DATE_SUB(MAX(event_date), INTERVAL 2 DAY) FROM {{ this }})
{% endif %}`,
        codeLanguage: 'sql',
        options: [
          '`DATE_SUB` disables BigQuery pruning.',
          'BigQuery cannot prune partitions using a dynamic inline scalar subquery `(SELECT MAX(...) FROM {{ this }})` cleanly without scanning/evaluating `{{ this }}`! dbt-bigquery pre-computes **`_dbt_max_partition`** from metadata before running your query—use `WHERE event_date >= DATE_SUB(_dbt_max_partition, INTERVAL 2 DAY)` for literal constant pruning!',
          'Replace `MAX(event_date)` with `MIN(event_date)`.',
          'Use `LIMIT 1` inside the subquery.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'dbt-bigquery automatically inspects destination partition metadata (`INFORMATION_SCHEMA.PARTITIONS`) for zero cost before executing SQL and binds the literal maximum partition value into **`_dbt_max_partition`**—turning your `WHERE` clause into a compile-time constant that prunes source partitions cleanly!',
          whyOptionsFail: [
            '`DATE_SUB` on a constant date prunes partitions cleanly.',
            'Verified: `_dbt_max_partition` substitutes a metadata-resolved literal date for $0 partition pruning.',
            '`MIN(event_date)` would reprocess the entire dataset back to day 1!',
            '`LIMIT 1` inside `MAX()` has zero effect on partition pruning.',
          ],
          interviewerFollowUp:
            'Wait: what edge case occurs with `_dbt_max_partition` if **`stg_events` receives 0 new rows today** vs what happens when `_dbt_max_partition` is `NULL` on an empty table?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Silent Schema Drop With Default `on_schema_change="ignore"`',
        scenarioPrompt:
          'An upstream team adds column `payment_method_subtype` to `stg_payments`. You update your incremental `fct_payments` `SELECT` query cleanly and deploy `dbt run`. Downstream BI dashboards fail with **`Column payment_method_subtype not found`** even though `dbt run` succeeded green! Why didn’t dbt add the column to `fct_payments`?',
        options: [
          'BigQuery forbids adding columns to existing tables.',
          'dbt incremental models default to **`on_schema_change="ignore"`**—meaning dbt matches ONLY columns already existing on `{{ this }}` and **silently drops new columns** unless you set **`on_schema_change="append_new_columns"`** (or `sync_all_columns`) or run `--full-refresh`!',
          'You needed to rename the table.',
          'Incremental models never support `SELECT *`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'By default (`on_schema_change="ignore"`), dbt avoids mutating existing production tables during incremental runs—silently omitting any newly added SQL columns! Setting `on_schema_change="append_new_columns"` (or `sync_all_columns`, or `fail` to alert explicitly!) prevents silent missing-column surprises.',
          whyOptionsFail: [
            'BigQuery natively supports `ALTER TABLE ADD COLUMN` seamlessly.',
            'Verified: dbt defaults to `on_schema_change="ignore"`; set `append_new_columns` / `sync_all_columns` (or `--full-refresh`).',
            'Renaming breaks every downstream view and BI workbook.',
            '`SELECT *` works fine once `on_schema_change` handles schema evolution.',
          ],
          interviewerFollowUp:
            'Wait: even WITH `on_schema_change="append_new_columns"`, what values will **historical rows** in `fct_payments` have for `payment_method_subtype` unless you backfill?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'dbt Slim CI (`state:modified+ --defer`) Slashing PR Build Time From 90m to 2m',
        scenarioPrompt:
          'Your dbt project has **650 models**. Right now every Pull Request runs `dbt build` across all 650 models into a fresh PR schema—taking **95 minutes** and burning $150/PR! An analyst edits just **1 downstream mart model `mart_daily_kpis.sql`**. Which dbt CI command tests ONLY what changed + children without rebuilding all 649 untouched models?',
        options: [
          '`dbt run --full-refresh`',
          '**Slim CI**: download Production’s `manifest.json` artifact into `./prod_state/` and run **`dbt build --select state:modified+ --defer --state ./prod_state`**—building/testing ONLY the modified model (+ downstream children) while **deferring untouched upstream `ref()`s** directly to Production tables!',
          '`dbt test --exclude *`',
          'Run dbt only once a month manually.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '**`state:modified+ --defer --state ./prod_state`** is dbt’s crown-jewel CI optimization: `state:modified+` selects only edited models + downstream dependents, while `--defer` resolves untouched `{{ ref("stg_orders") }}` references seamlessly against the already-built Production tables (read-only)!',
          whyOptionsFail: [
            '`--full-refresh` builds all 650 models from scratch, taking even longer than 95 minutes.',
            'Verified: Slim CI (`state:modified+ --defer`) runs fast, cheap, production-realistic PR checks.',
            'Excluding all tests ships bugs straight to production.',
            'Monthly runs leave broken PRs undetected for weeks.',
          ],
          interviewerFollowUp:
            'If a PR modifies an **incremental model** like `fct_events` (normally scanning 5 TB in Prod), what **Slim CI environment trick** (`target.name == "ci"` date limit) prevents PR CI from scanning 5 TB on that modified model?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'dbt Snapshot Hard-Delete Blindness (`invalidate_hard_deletes`)',
        scenarioPrompt:
          'You build a dbt Snapshot (`strategy="timestamp"`, `updated_at="modified_at"`) tracking `crm_subscriptions` SCD Type 2 history. Yesterday a customer’s trial row was **hard-deleted** (`DELETE FROM subscriptions WHERE id = 99`) in the source CRM (`Fivetran` also hard-deleted it or dropped it). Your snapshot still shows `id = 99` as active (`dbt_valid_to IS NULL`)! What snapshot setting fixes this?',
        codeSnippet: `{% snapshot snap_subscriptions %}
{{ config(
    target_schema='snapshots',
    unique_key='id',
    strategy='timestamp',
    updated_at='modified_at'
) }}
SELECT * FROM {{ source('crm', 'subscriptions') }}
{% endsnapshot %}`,
        codeLanguage: 'sql',
        options: [
          'Switch `strategy` to `"check"`.',
          'Add **`invalidate_hard_deletes=True`** to the snapshot `config(...)`—causing dbt to detect previously open snapshot keys now missing from the source `SELECT` and close them cleanly with `dbt_valid_to = CURRENT_TIMESTAMP`!',
          'Add `WHERE id IS NOT NULL`.',
          'Run `dbt snapshot --full-refresh` every night (wiping all history!).',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'By default, dbt snapshots only insert/close keys present in the incoming `SELECT`. If a row vanishes completely from source (`DELETE`), dbt leaves `dbt_valid_to = NULL` forever unless **`invalidate_hard_deletes=True`** is enabled!',
          whyOptionsFail: [
            '`strategy="check"` compares column changes on rows present in source; without `invalidate_hard_deletes=True`, deleted rows still remain open!',
            'Verified: `invalidate_hard_deletes=True` automatically closes `dbt_valid_to` when keys disappear from source.',
            'Missing keys aren’t `NULL`—they simply don’t appear in the source table.',
            'NEVER run `--full-refresh` on a dbt Snapshot—it permanently destroys accumulated Type 2 historical versions!',
          ],
          interviewerFollowUp:
            'Why must you **NEVER** casually run `dbt run --full-refresh` or drop/recreate a `dbt snapshot` table in production?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Late-Arriving `insert_overwrite` Lookback vs Missing `unique_key` Deduplication',
        scenarioPrompt:
          'Your `insert_overwrite` model partitions by `event_date` and reprocesses the **last 3 days** every hour. Inside those 3 days, the upstream Fivetran/Dataflow staging table occasionally delivers **duplicate `event_id`s**. Because `insert_overwrite` replaces whole partitions WITHOUT `unique_key` merging across partitions, what happens if you forget `QUALIFY ROW_NUMBER()` inside the model SQL—or if an `event_id` spans `2026-05-09` and `2026-05-10`?',
        options: [
          '`insert_overwrite` automatically deduplicates `event_id` globally.',
          '`insert_overwrite` blindly overwrites the target partitions with whatever rows your `SELECT` emits! You MUST add explicit **`QUALIFY ROW_NUMBER() OVER (PARTITION BY event_id ORDER BY ingested_at DESC) = 1`** inside your `SELECT`—AND if an updated `event_id` could move across partition dates, use bounded `MERGE` on `unique_key` instead of `insert_overwrite`!',
          'Set `materialized="ephemeral"`.',
          'Increase `partitions` lookback to 3,000 days.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`insert_overwrite` does NOT merge or deduplicate rows inside the new partition—it literally executes `INSERT OVERWRITE` with your `SELECT` result! If your staging source contains duplicates, your mart inherits duplicates unless you deduplicate (`QUALIFY ROW_NUMBER()`). Moreover, if an order’s `event_date` itself can mutate across dates, `insert_overwrite` would leave the old copy in the old partition whereas `MERGE` updates it properly.',
          whyOptionsFail: [
            '`insert_overwrite` performs partition replacement, not key-based deduplication.',
            'Verified: Deduplicate explicitly (`QUALIFY ROW_NUMBER()`) inside `insert_overwrite`, and use bounded `MERGE` if keys migrate across partition dates.',
            'Ephemeral models materialize nothing and re-scan raw data repeatedly.',
            '3,000-day overwrite reprocesses 8 years every hour!',
          ],
          interviewerFollowUp:
            'In `insert_overwrite` on BigQuery, why is **`partitions=[...]` (static partition list)** faster & cheaper than BigQuery’s dynamic `insert_overwrite` detection when you know you only touch the last 3 days?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Enforcing Downstream Guarantees With dbt Model Contracts',
        scenarioPrompt:
          'Upstream analytics engineers casually rename `revenue_usd` to `gross_revenue` or silently change `order_id` from `INT64` to `STRING` inside a shared dbt model consumed by 4 external Looker dashboards and 2 ML pipelines—breaking downstream consumers every month! What dbt 1.5+ feature turns schema changes into **compile/build-time blockers**?',
        options: [
          'Write a comment `# DO NOT CHANGE` at the top of the `.sql` file.',
          'Enable **dbt Model Contracts (`config: {contract: {enforced: true}}`)** explicitly declaring every column’s exact **`name`** and **`data_type`** (plus constraints)—failing the build *before* creating/replacing the table if SQL output drifts, paired with **Model Versions (`v1 -> v2`)** for breaking changes!',
          'Convert all columns to `STRING` so types never change.',
          'Add `severity: warn` on `not_null`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Traditional `schema.yml` tests run *after* the model already overwrote the table (and don’t verify column `data_type`!). Enforced **Model Contracts** compile DDL/type assertions *at build time*, rejecting breaking column renames or type shifts (`INT64 -> FLOAT64`) before a single downstream pipeline sees bad structure!',
          whyOptionsFail: [
            'Comments don’t block merges or SQL type changes (`SUM(int)` vs `AVG(int)` returning `FLOAT64`!).',
            'Verified: `contract: {enforced: true}` + dbt Model Versions (`_v1`, `_v2`) guarantee schema stability across teams.',
            'Casting everything to `STRING` breaks downstream math, sorting, and BigQuery compression.',
            '`warn` tests don’t validate column data types or block schema breaks.',
          ],
          interviewerFollowUp:
            'When you genuinely MUST change `order_id` from `INT64` to `STRING` under a Model Contract, how do **dbt Model Versions (`latest_version: 2`, `deprecation_date`)** let downstream consumers migrate smoothly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Zero-Cost Logic Validation With dbt Unit Tests (`dbt test --select test_type:unit`)',
        scenarioPrompt:
          'A complex dbt SQL model computes prorated SaaS subscription refunds across leap years, mid-month upgrades, and negative credits (`CASE WHEN ...`). Testing a fix currently requires loading dummy rows into BigQuery dev tables and waiting 4 minutes per iteration! What dbt 1.8+ native feature tests complex SQL edge cases in seconds with **inline mocked inputs**?',
        options: [
          'Run `dbt run --target prod` and check manually.',
          '**dbt Unit Tests (`unit_tests:` in YAML)**: define small inline mocked rows for `{{ ref(...) }}` / `{{ source(...) }}` inputs and `expect: {rows: [...]}`—allowing dbt to evaluate your model SQL purely against inline `UNION ALL` CTE mocks without scanning production tables!',
          'Rewrite the SQL model in bash.',
          'Use `unique` and `not_null` tests only.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Traditional dbt schema tests (`unique`, `not_null`, `accepted_values`) validate **data**, NOT edge-case SQL math! Native **dbt Unit Tests** inject tiny 3-row CTE overrides for upstream inputs and assert exact expected output rows—testing leap-year/proration logic fast, deterministically, and cheaply in CI!',
          whyOptionsFail: [
            'Testing unverified proration logic straight in Prod breaks billing dashboards.',
            'Verified: dbt `unit_tests:` validate intricate SQL business logic cleanly using mocked inline inputs.',
            'Rewriting SQL in bash moves logic out of the warehouse.',
            '`not_null` passes even when your proration formula overcharges 50%!',
          ],
          interviewerFollowUp:
            'When an incremental model uses `is_incremental()` logic (`{{ this }}`), how can a **dbt Unit Test** test **both** full-refresh mode AND incremental-merge behavior using `overrides: {macros: {is_incremental: true}}`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Ephemeral Model CTE Inlining Explosion (`materialized="ephemeral"`)',
        scenarioPrompt:
          'A team sets **`materialized="ephemeral"`** on `int_session_attribution` (a heavy 4-way window-function transform) *"to save warehouse storage"*. Now 5 downstream marts reference `{{ ref("int_session_attribution") }}` twice each—and BigQuery fails with **`Query exceeded resource limits / SQL too complex`**! Why did `ephemeral` blow up compute?',
        options: [
          'Ephemeral models save to Glacier tape storage.',
          'Ephemeral models create **no table or view**—dbt copy-pastes their entire SQL inline as nested **CTEs inside every downstream model** (here **10 full redundant recomputations** per build!)! Materialize shared heavy intermediates as **`table`** or **`incremental`** (or **`view`** if lightweight)!',
          'BigQuery forbids CTEs inside dbt.',
          'Ephemeral models require Snowflake.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`ephemeral` literally expands into inline `WITH __dbt__cte__...` blocks inside every caller! For simple 5-line renames it’s great; for heavy multi-join window intermediates reused by 5 models, it duplicates expensive compute 5x–10x and creates monstrous unreadable compiled SQL!',
          whyOptionsFail: [
            'Ephemeral materializes zero storage—it inlines SQL CTEs.',
            'Verified: Switch heavy shared intermediates from `ephemeral` to `table` or `incremental` so compute runs ONCE.',
            'BigQuery loves clean CTEs; 10x nested duplicate window CTEs is what blows limits.',
            'Ephemeral works identically across BigQuery, Snowflake, Postgres, and Databricks.',
          ],
          interviewerFollowUp:
            'When IS **`materialized="ephemeral"`** actually useful vs **`materialized="view"`** vs **`materialized="table"`**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: '`dbt test --store-failures` vs Blocking Downstream Models With `dbt build`',
        scenarioPrompt:
          'Previously your Airflow DAG ran `dbt run` followed by `dbt test`. Last night a staging deduplication bug produced **duplicate `order_id`s** in `stg_orders`—so `dbt run` built corrupted `fct_orders` and `mart_finance` FIRST, and only THEN did `dbt test` fail at the end (leaving corrupted `mart_finance` live for Looker!). What single dbt command stops corruption from propagating downstream?',
        options: [
          'Run `dbt test` before `dbt run` (testing yesterday’s stale tables!).',
          'Use **`dbt build`**, which executes models, snapshots, seeds, and **tests in DAG topological order**—running tests on `stg_orders` **immediately** after `stg_orders` builds and **skipping downstream `fct_orders` / `mart_finance`** automatically if `stg_orders` fails a test!',
          'Delete `stg_orders` tests.',
          'Run `dbt docs generate` instead.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Running `dbt run` then `dbt test` allows bad staging rows to pollute every downstream mart before tests ever execute! **`dbt build`** interleaves execution and testing node-by-node (`stg_orders` -> `test(stg_orders)` -> `fct_orders`), halting downstream propagation on the exact broken node—and pairing with `--store-failures` saves offending duplicate keys for instant debugging!',
          whyOptionsFail: [
            'Running `dbt test` before `dbt run` only tests *yesterday’s* tables, not today’s incoming staging data!',
            'Verified: `dbt build` tests each node immediately before unlocking downstream dependents.',
            'Removing tests leaves corruption completely invisible.',
            '`dbt docs generate` builds documentation HTML, not DAG execution gates.',
          ],
          interviewerFollowUp:
            'Even WITH `dbt build`, if `stg_orders` itself already replaced `stg_orders` in-place *before* failing `test(stg_orders)`, what **staging-schema WAP / dbt-Snowflake swap / BigQuery view-alias** keeps even `stg_orders` uncorrupted?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Breaking BigQuery `dbt run` Into Multi-Run Tags vs Oversized `threads` Throttling',
        scenarioPrompt:
          'Someone bumps `threads: 64` in `profiles.yml` thinking 64 parallel threads will make dbt 8x faster. Instead, BigQuery throws **`403 Exceeded concurrent query limit`** and Snowflake queues 50 queries behind warehouse concurrency limits! What causes this and how do you size dbt `threads` properly?',
        options: [
          'Bump `threads: 256` to overpower the API.',
          '`threads` controls concurrent open queries submitted simultaneously by dbt—BigQuery interactive queries (default ~100/project) or a Medium Snowflake warehouse (`MAX_CONCURRENCY_LEVEL = 8`) thrash or hit quota errors at `threads: 64`! Tune **`threads: 4–16`** matched to warehouse concurrency + **`priority: batch`** where appropriate!',
          'Always set `threads: 1` globally.',
          'Use `ephemeral` everywhere.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Too many threads create lock contention, quota bursts, and context-switching overhead across warehouse queues without speeding up the critical path! Matching `threads` (`4–16`) to actual DAG width and warehouse slot/concurrency limits maximizes throughput cleanly.',
          whyOptionsFail: [
            '256 threads immediately triggers severe API rate/concurrency throttling.',
            'Verified: Tune dbt `threads` (`4–16`) to match warehouse slot/concurrency budgets.',
            '`threads: 1` serializes completely independent staging tables needlessly.',
            'Ephemeral reduces parallelism inside bloated SQL instead of tuning concurrency cleanly.',
          ],
          interviewerFollowUp:
            'In Snowflake + dbt specifically, how do you assign a **larger XL virtual warehouse ONLY to one heavy 10-TB model** while keeping the other 200 models on a cheap X-Small warehouse?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Source Freshness Checks (`dbt source freshness`) Catching Silent Ingestion Stalls',
        scenarioPrompt:
          'Your Fivetran/Airbyte connector to Stripe silently paused 36 hours ago due to an expired OAuth token. Your daily `dbt build` runs cleanly every morning with **0 errors**, simply re-aggregating zero new Stripe rows! What native dbt check catches stalled upstream sources immediately?',
        options: [
          'Check `not_null` on `stripe_payments.id` (still passes on old historical rows!).',
          'Configure **`freshness: {warn_after: ..., error_after: ...}` + `loaded_at_field`** in `sources.yml` and run **`dbt source freshness`** at the start of the DAG—failing immediately if `MAX(loaded_at)` lags behind SLA!',
          'Add `unique` test on `id`.',
          'Run `dbt compile`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A paused ingestion connector produces **zero failing row-level constraints**—old rows remain unique and non-null! **`dbt source freshness`** queries `MAX(loaded_at_field)` against `CURRENT_TIMESTAMP` and immediately trips `warn_after` / `error_after` alerts when Fivetran/Airbyte stops delivering.',
          whyOptionsFail: [
            '`not_null` passes on historical rows when zero new rows arrive.',
            'Verified: `dbt source freshness` catches silent upstream ingestion stalls before downstream models run.',
            '`unique` also passes when an upstream feed stops writing.',
            '`dbt compile` only renders Jinja SQL strings without querying any warehouse data.',
          ],
          interviewerFollowUp:
            'In `dbt source freshness`, why should `loaded_at_field` be the **pipeline ingestion timestamp (`_fivetran_synced` / `_airbyte_extracted_at`)** rather than user `created_at`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Jinja `execute` Flag Trap During `dbt parse` / `dbt compile`',
        scenarioPrompt:
          'You write a dynamic dbt macro using `run_query("SELECT DISTINCT region FROM dim_regions")` to dynamically pivot columns (`region_US`, `region_EU`). During `dbt docs generate` or CI `dbt parse` (before tables exist in an empty schema!), dbt crashes with **`NoneType object is not iterable`**! What built-in Jinja guard did you forget?',
        codeSnippet: `{% set results = run_query("SELECT DISTINCT region FROM " ~ ref('dim_regions')) %}
{% for r in results.columns[0].values() %} ... {% endfor %}`,
        codeLanguage: 'sql',
        options: [
          'Use `SELECT *` instead of `SELECT DISTINCT`.',
          'During dbt’s **parse phase**, `run_query()` does NOT hit the warehouse and returns **`None`**! Wrap query-result iteration strictly inside **`{% if execute %}`** (with an `{% else %} [] {% endif %}` fallback) so parsing/compiling succeeds cleanly!',
          'Wrap `run_query` inside `{{ config(...) }}`.',
          'Hardcode `execute = True` at the top of the `.sql` file.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'dbt parses all Jinja files to build the DAG (`manifest.json`) *before* executing SQL—during parse time `execute` is `False` and `run_query()` returns `None`! Checking `{% if execute %}` is mandatory around any `run_query()` result dereference.',
          whyOptionsFail: [
            '`SELECT *` still returns `None` during parse time.',
            'Verified: Wrapping `run_query()` handling in `{% if execute %}` prevents parse-time `NoneType` crashes.',
            '`config(...)` runs during parse time too and makes it fail identically.',
            'Shadowing `execute` breaks dbt’s internal two-phase parse/run lifecycle.',
          ],
          interviewerFollowUp:
            'Even better: why does dbt offer **`dbt_utils.get_column_values()`** instead of writing raw `run_query()` loops?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Avoiding `generate_schema_name` Collision Between Developers in Shared Warehouse',
        scenarioPrompt:
          'Two analytics engineers run `dbt run` locally from their laptops targeting BigQuery dev (`target.schema = "dbt_alice"` and `"dbt_bob"`). Because `mart_finance.sql` configures `+schema: finance`, **both laptops write into the SAME `analytics_finance` / `dbt_alice_finance` vs shared `finance` schema**, overwriting each other’s unmerged PR work! How does dbt’s `generate_schema_name` macro isolate dev vs prod cleanly?',
        options: [
          'Tell Bob and Alice to coordinate on Slack who gets to run dbt each hour.',
          'Override **`macros/generate_schema_name.sql`** so in **`target.name == "prod"`** custom `+schema` resolves cleanly to `finance` (no prefix), whereas in **`dev` / `ci`** all models resolve to **`dbt_alice` / `dbt_alice_finance`** (`target.schema` isolated per developer/PR)!',
          'Give every developer their own separate Google Cloud billing account.',
          'Use only one schema `public` for prod and dev.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'dbt’s default `generate_schema_name` concatenates `target_schema_custom_schema` (`dbt_alice_finance` in dev AND `prod_finance` in prod!). Overriding `generate_schema_name` gives Prod clean domain schemas (`finance`, `marketing`) while keeping every developer and CI PR cleanly sandboxed in `dbt_<user>_*` or a single isolated dev dataset!',
          whyOptionsFail: [
            'Manual locking slows an entire data org to a crawl.',
            'Verified: Customizing `generate_schema_name` isolates dev/CI sandboxes while keeping Prod schemas clean.',
            'Separate Cloud accounts break shared raw/prod reference visibility (`--defer`).',
            'Sharing `public` across prod and dev lets laptops overwrite Prod dashboards!',
          ],
          interviewerFollowUp:
            'In **Slim CI (`--defer --state prod_manifest`)**, why is keeping dev/CI schemas completely isolated from Prod **critical** when running `dbt test`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Choosing `timestamp` vs `check` Strategy in `dbt snapshot`',
        scenarioPrompt:
          'You need SCD Type 2 tracking on an operational `product_pricing` table (`50M` rows) ingested daily, yet the legacy Postgres table **lacks a reliable `updated_at` timestamp** (prices get updated without bumping any timestamp column!). Which `dbt snapshot` strategy catches silent in-place updates reliably, and what cost/caveat does it carry?',
        options: [
          'Use `strategy="timestamp"` on `created_at` (misses all updates!).',
          'Use **`strategy="check"`** with `check_cols=["price_cents", "currency", "tier"]` (or `"all"`): dbt hashes the tracked columns and detects any mutated value without needing `updated_at`—at the cost of scanning/comparing source columns (`check_cols` scoped strictly to meaningful fields keeps scans lean)!',
          'Use `unique_key=None`.',
          'Run `INSERT OVERWRITE` daily without snapshots.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Without a trustworthy monotonic `updated_at`, `strategy="timestamp"` silently misses updates! `strategy="check"` compares column values (`check_cols=[...]`) directly against open `dbt_valid_to IS NULL` snapshot rows—listing specific columns (`check_cols=["price_cents", ...]`) prevents noisy non-business metadata columns (`_fivetran_synced`) from creating junk SCD2 versions!',
          whyOptionsFail: [
            '`created_at` never updates on edits, so `strategy="timestamp"` misses 100% of price changes.',
            'Verified: `strategy="check"` with explicit `check_cols=[...]` tracks Type 2 edits reliably without `updated_at`.',
            '`unique_key` is mandatory for dbt snapshots.',
            '`INSERT OVERWRITE` destroys previous historical pricing states.',
          ],
          interviewerFollowUp:
            'What happens if someone puts **`check_cols="all"`** on a Fivetran/Airbyte source table that contains `_fivetran_synced` or `_airbyte_extracted_at`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Cross-Model Singular Tests & Custom Generic Tests for Financial Reconciliation',
        scenarioPrompt:
          'Simple `not_null` and `unique` tests pass 100% on `mart_daily_revenue`—yet last week a subtle `LEFT JOIN` fan-out silently inflated daily revenue by +18% vs raw `stg_stripe_charges`! How do you automate **source-to-target financial reconciliation** directly inside dbt tests?',
        options: [
          'Add another `not_null` test.',
          'Write a **Singular dbt Test** (in `tests/assert_revenue_reconciles.sql`) or custom **Generic Test** (`dbt_utils.equality` / aggregate diff test) asserting `ABS(SUM(mart.net_usd) - SUM(stg.net_usd)) <= 0.01` grouped by `order_date`—failing `dbt build` automatically on any join fan-out or drop!',
          'Check row counts with `wc -l`.',
          'Set `severity: error` on `accepted_values`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Uniqueness tests only catch primary-key duplicates if you *forgot* `GROUP BY`—if a fan-out happens *inside* a `SUM(...) GROUP BY order_date` CTE, `order_date` remains unique while dollars double! Cross-layer **aggregate reconciliation singular tests** catch financial fan-out and dropped rows immediately.',
          whyOptionsFail: [
            '`not_null` doesn’t detect inflated `SUM(amount)` values.',
            'Verified: Cross-layer aggregate reconciliation tests catch join fan-out and silent drops reliably.',
            '`wc -l` doesn’t run inside BigQuery/Snowflake.',
            '`accepted_values` checks enum strings, not continuous dollar sums.',
          ],
          interviewerFollowUp:
            'In dbt, how does a **Singular Test** query signal **Pass vs Fail** (`0 rows returned` vs `>0 rows returned`)?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: '`dbt seed` Anti-Pattern for Growing Transactional Data',
        scenarioPrompt:
          'An engineer commits a **45 MB CSV (`user_events_dump.csv`, 400,000 rows)** into `seeds/` and runs `dbt seed` in CI. Git clones slow down, `dbt seed` times out inserting 400K rows via batched `INSERT` statements, and CI breaks! What IS `dbt seed` strictly meant for?',
        options: [
          'Storing multi-gigabyte raw log exports in Git.',
          '`dbt seed` is strictly for **small, static, version-controlled lookup mappings** (e.g., `country_codes.csv`, `fiscal_calendar.csv`, `currency_names.csv` — usually **< 1–5 MB**); large datasets belong in **GCS/S3 External Tables, BigQuery Load Jobs, or ingestion tools (Fivetran/Airbyte/Dataflow)**!',
          'Replacing `dbt snapshot`.',
          'Storing binary images.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Seeds live in Git and load via slow SQL `INSERT` batches (`dbt seed` was never designed as a bulk loader!). Keep `seeds/` strictly for tiny static reference lookups; load real data straight from GCS/S3 via Cloud Load Jobs / ELT.',
          whyOptionsFail: [
            'Putting MB/GB CSV dumps in Git bloats repo history forever and slows `dbt seed` to a crawl.',
            'Verified: Reserve `dbt seed` for small static lookup tables; use GCS/Load Jobs/ELT for real volumes.',
            'Seeds overwrite static CSVs; they don’t track SCD Type 2 history.',
            'Git/dbt seeds shouldn’t store binary blobs.',
          ],
          interviewerFollowUp:
            'If a lookup CSV (`zip_to_dma.csv`) is `80 MB` and changes monthly, how do you load it cleanly with dbt without committing 80 MB into Git?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Avoiding `SELECT *` Across dbt `staging -> marts` Layers',
        scenarioPrompt:
          'A `mart_customers` model starts with `SELECT * EXCEPT(internal_note) FROM {{ ref("stg_customers") }} JOIN {{ ref("int_orders") }} USING (customer_id)`. Next sprint a teammate adds `created_at` to `int_orders` (already present in `stg_customers`!), breaking `mart_customers` with **`Ambiguous column name created_at`**! Why do elite dbt style guides ban `SELECT *` downstream of staging?',
        options: [
          '`SELECT *` runs 10x slower in BigQuery views.',
          'Explicit column selection in `intermediate` and `mart` models provides **self-documenting lineage**, prevents **column-name ambiguity collisions across joins**, protects **Model Contracts**, and ensures **BigQuery columnar projection** skips reading dozens of unused upstream columns!',
          '`USING (customer_id)` is invalid SQL.',
          'dbt refuses to parse `*`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In columnar cloud warehouses (BigQuery, Snowflake), `SELECT *` inside downstream marts both **multiplies scan costs** (reading every unused source column) AND creates brittle coupling where upstream additions cause ambiguous-column build failures or contract breaks!',
          whyOptionsFail: [
            'It’s not just views—every materialized `SELECT *` table scan pays full columnar I/O across unwanted columns too.',
            'Verified: Explicit column lists prevent join ambiguity, protect contracts, and cut columnar scan costs.',
            '`USING (customer_id)` is valid ANSI/BigQuery SQL.',
            'dbt parses `SELECT *` fine; the break happens at warehouse compile time.',
          ],
          interviewerFollowUp:
            'Wait: where is the **one place** in a dbt DAG where `SELECT *` (or `source` -> `staging` column renaming) is deliberately kept tightly controlled?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Exposures (`exposures.yml`) Mapping BI Dashboards & ML Pipelines Back to dbt Models',
        scenarioPrompt:
          'You want to deprecate and drop `int_legacy_sessions` from dbt because no downstream dbt SQL model `ref()`s it anymore. Just before merging the delete PR, Finance panics: *"Our executive Tableau board queries `int_legacy_sessions` directly via JDBC!"* How does dbt document and protect external downstream consumers inside the lineage graph?',
        options: [
          'Delete models blindly and wait for Slack complaints (scream test).',
          'Declare **dbt Exposures (`exposures.yml`)** with `depends_on: [ref("...")]`, owner emails, and BI URLs—making external Tableau/Looker/ML dependencies visible right in **`dbt docs` lineage**, searchable via `dbt ls --select +exposure:exec_board`, and governed cleanly!',
          'Create dummy empty SQL views named `tableau_reminder`.',
          'Forbid Looker/Tableau from querying the warehouse.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Half of real warehouse lineage leaves the SQL DAG into BI tools, Reverse ETL (Census/Hightouch), and ML feature jobs! **dbt Exposures** close that blind spot—connecting external dashboards directly to upstream models so engineers see blast radius instantly and can even run `dbt build -s +exposure:board_kpis`!',
          whyOptionsFail: [
            'Scream-testing breaks executive reporting and erodes trust in Data Engineering.',
            'Verified: `exposures.yml` integrates BI/Reverse-ETL/ML consumers directly into dbt lineage and selectors.',
            'Fake SQL views create dead clutter without URL/owner metadata or `exposure:` selector support.',
            'BI dashboards exist specifically to query curated warehouse marts.',
          ],
          interviewerFollowUp:
            'Combine Exposures with best practice: why should Tableau/Looker **ONLY ever point at `mart_` / `rpt_` models** (`access: public` + Model Contracts) rather than `stg_` or `int_` tables?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'SQL Linting (`SQLFluff`) + `dbt-checkpoint` Pre-Commit Hygiene',
        scenarioPrompt:
          'With 12 engineers writing dbt SQL across 3 time zones, PR reviews get bogged down debating commas, lowercase keywords, missing column descriptions, and forgotten `not_null` tests on primary keys! What automated DataOps tooling moves style & coverage enforcement out of human PR comments into CI?',
        options: [
          'Write a 40-page Confluence PDF nobody reads.',
          'Wire **`SQLFluff` (`templater = dbt`)** for deterministic SQL formatting/linting + **`dbt-checkpoint` pre-commit / CI hooks** enforcing that every new mart model includes `description` and primary-key `unique` + `not_null` tests automatically!',
          'Let everyone format SQL differently.',
          'Reject PRs manually on Fridays.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Automated `SQLFluff` + `dbt-checkpoint` eliminates style bikeshedding in code reviews and enforces baseline governance (every mart PK tested + documented) consistently at zero ongoing human cost.',
          whyOptionsFail: [
            'Static docs don’t catch missing PK tests on Friday afternoon commits.',
            'Verified: `SQLFluff` + `dbt-checkpoint` automate formatting and test/doc coverage checks in CI.',
            'Inconsistent dialects and messy formatting make diffs noisy and hide logic bugs.',
            'Manual Friday rejections stall velocity.',
          ],
          interviewerFollowUp:
            'Why does `SQLFluff` need **`sqlfluff-templater-dbt`** (rather than plain ANSI SQL linting) when checking dbt `.sql` models?',
        },
      },
    ],
  }),
];
