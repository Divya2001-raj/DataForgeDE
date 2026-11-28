import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const SYSDESIGN_SETS_3_4: McqSet[] = [
  buildMcqSet({
    id: 'mcq-sysdesign-03',
    setNumber: 19,
    trackId: 'sysdesign',
    trackSetIndex: 3,
    title: 'Legacy Flume / Hadoop Migrations, Dual-Write & Shadow Cutover',
    focusSummary: 'Decommissioning Apache Flume/HDFS/MapReduce/Hive safely, strangler-fig migrations, CDC cutovers, and data validation parity.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Breaks down zero-loss enterprise legacy-to-cloud migrations (like migrating 10+ TB/day Flume/Hadoop banking pipelines to GCP).',
        explanation:
          'Google Cloud Consulting Data Engineers routinely rescue fragile on-prem Apache Flume, Sqoop, Oozie, Hive, and Teradata estates. Legacy Flume agents drop bursts when HDFS NameNode stalls or channels overflow; Hive pipelines suffer small-files NameNode OOMs. Moving to GCP safely requires a phased **Strangler Fig + Dual-Write + Automated Shadow Parity** strategy—never risky weekend big-bang flips.',
        keyTerms: [
          {
            term: 'Apache Flume Memory vs File Channel',
            definition: 'Flume’s Memory Channel buffers bursts fast in RAM (losing data on agent crash!), while File Channel writes WAL to disk for durability at the cost of local disk IOPS.',
          },
          {
            term: 'Strangler Fig Migration Pattern',
            definition: 'Migrating slice-by-slice (ingest -> Bronze -> Silver -> marts) behind stable views/contracts rather than rewriting everything at once in a single big-bang weekend.',
          },
          {
            term: 'Shadow Validation / Parity Gate',
            definition: 'Running legacy and cloud pipelines concurrently on identical production inputs and comparing row-level hashes & aggregate sums automatically (`Data Validation Tool`) for 14+ days before cutover.',
          },
          {
            term: 'Reverse Sync / Parallel Rollback Window',
            definition: 'Keeping the legacy cluster warm in read/parallel mode for 2–4 weeks post-cutover so any unanticipated downstream consumer issue rolls back cleanly in minutes.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows step-by-step how a 10+ TB/day banking Flume-to-PubSub/Dataflow/BigQuery migration executes with zero lost transactions.',
        title: 'Zero-Loss Migration of 10 TB/Day Banking Flume Agents to GCP',
        input: '60 on-prem Flume agents writing Avro to HDFS -> nightly Hive ETL -> Oracle reporting (breaking 6 AM SLA whenever bursts hit).',
        transformation:
          'Phase 1: Tee/dual-write Flume sinks (or Kafka/CDC bridge) to Pub/Sub -> Dataflow -> BigQuery Bronze (legacy HDFS untouched). Phase 2: Translate Hive -> BigQuery SQL/Dataform; run DVT nightly parity for 14 days (`diff == 0`). Phase 3: Cut BI/regulatory consumers over to BigQuery behind views; keep HDFS warm 14 days; decommission Flume/Hadoop.',
        output: 'End-to-end latency drops from 6h batch to <15s streaming, 0 dropped bursts, 100% regulatory parity.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Lists concrete migration engineering steps that de-risk enterprise cloud transitions.',
        steps: [
          {
            stepTitle: 'Step 1: Never Migrate Legacy Tech Debt 1:1 Without Modernization Checkpoints',
            detail: 'Convert Sqoop full-table dumps to incremental CDC (Datastream), Flume -> Pub/Sub + Dataflow, and Hive small-file partitions -> BigQuery partitioned/clustered or BigLake Iceberg.',
          },
          {
            stepTitle: 'Step 2: Run Automated Data Validation Tool (DVT) on Row Hashes, Null Counts & Sums',
            detail: 'Aggregate sum checks hide offsetting `+$100 / -$100` swaps! Verify row counts, column min/max, null counts, AND primary-key row checksums.',
          },
          {
            stepTitle: 'Step 3: Resolve Subtle Engine Semantic Differences Early',
            detail: 'Audit Hive/Oracle `NULL` sorting, `ROUND()` half-to-even vs half-up, UTC vs server local timezones, and empty string `""` vs Oracle `NULL` before shadow parity!',
          },
          {
            stepTitle: 'Step 4: Rehearse Rollback & Keep Legacy Warm Post-Cutover',
            detail: 'Never `rm -rf` or decommission Hadoop/Teradata on Day 1 of cutover—maintain parallel feed or standby snapshot through at least one full month-end close cycle.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Equips you with practical enterprise migration instincts for consulting architecture interviews.',
        clarifyingChecks: [
          'Are there strict regulatory month-end / quarterly audit cutoffs during the migration window?',
          'Can upstream producers dual-publish directly, or do we tap an existing Kafka/CDC/File landing tier?',
          'Which SQL/numeric semantic differences (`Oracle "" == NULL`, `Teradata INTEGER division`) could break parity?',
        ],
        baselineToOptimal:
          'Baseline proposes a 6-month dark rewrite followed by a weekend big-bang switch (high outage risk). Optimal uses Strangler Fig slice-by-slice cutover, dual-write shadow execution, automated DVT row-hash parity, and a post-cutover month-end warm rollback buffer.',
        commonTraps: [
          'Forgetting **Oracle treats empty string `""` as `NULL`**, whereas BigQuery/Postgres treats `""` as non-null distinct from `NULL`!',
          'Using Flume `MemoryChannel` during dual-write bridge (dropping messages whenever GCP Interconnect hiccups!).',
          'Checking only total row count during shadow validation without checking column values/decimals.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Flume Memory Channel Data Loss vs File Channel',
        scenarioPrompt:
          'In a legacy banking pipeline using **Apache Flume** configured with `channel.type = memory`, a 3-minute downstream HDFS/network stall triggers a JVM crash—and **1.2M banking transactions vanish permanently**! Why, and what replaces Flume in GCP?',
        options: [
          'Flume’s `memory` channel buffers events purely in volatile RAM without disk persistence; switching to `file` channel prevents RAM loss locally (at disk IOPS cost), and migrating to **Cloud Pub/Sub + Dataflow** provides replicated multi-zone durable buffering natively.',
          'Flume deletes transactions over $1,000.',
          'HDFS deletes files when Flume crashes.',
          'Memory channels write straight to BigQuery.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Flume’s in-memory channel sacrifices durability for speed—any agent OOM or crash wipes buffered un-flushed events. Pub/Sub persists every acknowledged publish redundantly across multiple zones before returning `200 OK`.',
          whyOptionsFail: [
            'Verified: Flume memory channel loses in-flight RAM bursts on crash; Pub/Sub + Dataflow provides durable multi-zone replication.',
            'Unrelated to payload amounts.',
            'HDFS keeps previously committed blocks; only in-flight Flume memory buffers vanished.',
            'Memory channels stay in local Flume JVM heap.',
          ],
          interviewerFollowUp:
            'During the temporary dual-write transition *before* decommissioning Flume completely, if you attach a second GCP Pub/Sub Sink onto Flume, what happens to the **legacy HDFS Sink** if the new Pub/Sub Sink stalls on an internet blip—unless they use **separate Flume Channels**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Flume Multiplexing Sink Isolation',
        scenarioPrompt:
          'Follow-up: While migrating off Flume, you attach a new `GCP_PubSub_Sink` alongside the existing `HDFS_Sink` using a **single shared Flume channel** (or synchronous fan-out). When GCP testing fails, the **production HDFS pipeline halts completely**! Why?',
        options: [
          'A single Flume channel delivers each event to only **one** sink (competing consumers!)—or if wrapped in synchronous failover/replication on one shared transaction, a stalled sink blocks the main pipeline! Use **Replicating Channel Selector into two independent File Channels** (`ch_hdfs` + `ch_gcp`) so GCP failures never impact prod HDFS.',
          'Flume supports only 1 sink per JVM.',
          'Pub/Sub locks HDFS NameNode.',
          'You should delete the HDFS sink immediately.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In Flume, **Replicating Channel Selector** copies incoming events into two separate durable channels (`ch_hdfs` and `ch_gcp`). Isolating buffers ensures a GCP firewall/quota glitch during testing can fill `ch_gcp` cleanly without touching production `ch_hdfs`!',
          whyOptionsFail: [
            'Verified: Replicating Channel Selector + separate isolated channels prevent test/cloud sink stalls from impacting prod HDFS.',
            'Flume supports multiple sinks cleanly when configured with isolated channels.',
            'Unrelated processes.',
            'Removing HDFS before parity validation violates zero-risk migration!',
          ],
          interviewerFollowUp:
            'What happens once `ch_gcp` fills up its disk limit (`capacity`) if GCP is paused for 48 hours—how do you prevent `ch_gcp` from blocking Flume sources cleanly (`optional` channel in Flume)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Oracle Empty String "" == NULL Dialect Trap',
        scenarioPrompt:
          'During a migration from **Oracle** to **BigQuery**, automated DVT parity checks show `COUNT(*) WHERE promo_code IS NULL` differs by 180,000 rows (`Oracle: 420k`, `BigQuery: 240k`) even though raw ingestion counts match 100%! Why?',
        options: [
          'BigQuery deletes empty strings automatically.',
          'In **Oracle**, an empty string `""` is silently treated as **`NULL`**, whereas BigQuery (ANSI SQL) treats `""` and `NULL` as **distinct values**! Standardize `NULLIF(TRIM(promo_code), "")` during migration or update downstream predicates cleanly.',
          'Oracle counts integers inside `IS NULL`.',
          'BigQuery converts `NULL` to `"NULL"`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'One of the most infamous enterprise SQL migration traps: Oracle stores `""` as `NULL` (`"" IS NULL` is TRUE in Oracle!). Standard SQL engines (BigQuery, Postgres, Snowflake, Spark) preserve `""` separately—breaking `IS NULL` filters, `COUNT(col)`, and `COALESCE` unless explicitly normalized with `NULLIF(col, "")`.',
          whyOptionsFail: [
            'BigQuery preserves `""` distinctly.',
            'Verified: Oracle `"" == NULL` vs ANSI BigQuery `"" != NULL` causes huge `IS NULL` and join discrepancies.',
            'False.',
            'BigQuery keeps SQL `NULL` distinct from text `"NULL"`.',
          ],
          interviewerFollowUp:
            'Name **one more** classic SQL dialect parity trap when migrating **Teradata / SQL Server** (`3 / 2` integer division or `ROUND(2.5)`) to BigQuery!',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'HDFS NameNode Small-Files Crisis in Legacy Hadoop',
        scenarioPrompt:
          'Before migrating a client off on-prem Hadoop/Hive, their HDFS cluster keeps crashing with **NameNode Heap OOM** because 10 years of hourly Spark/Flume jobs created **350 million tiny files** (`~150 bytes` metadata each in NameNode RAM!). How does moving to **GCS + BigQuery** eliminate the NameNode SPOF forever?',
        options: [
          'GCS/Colossus stores metadata in a distributed horizontally-sharded key-value metadata plane (no single JVM NameNode memory ceiling holding every file inode!), AND BigQuery’s managed storage compacts small streaming micro-batches automatically.',
          'GCS blocks storing more than 1 million files.',
          'BigQuery stores files inside a single Hadoop NameNode.',
          'GCS deletes files smaller than 1 MB automatically.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Traditional HDFS NameNode keeps the entire filesystem namespace in a single master JVM heap (~150 bytes/object -> 350M objects saturates 100+ GB heap!). Cloud object stores (GCS/Colossus) distribute metadata horizontally across Google’s planet-scale storage infrastructure.',
          whyOptionsFail: [
            'Verified: GCS/Colossus eliminates single-master NameNode heap OOM limits completely.',
            'GCS scales to billions of objects per bucket.',
            'Colossus is completely different from HDFS NameNode.',
            'GCS stores objects of any size down to 0 bytes (though batching small analytics files is still best for read speed!).',
          ],
          interviewerFollowUp:
            'Even though GCS doesn’t crash on 350M tiny files, why should you **compact** tiny files into 128 MB Parquet files during migration before loading into BigLake/Dataproc?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Sqoop Full-Dump Migration -> Datastream CDC',
        scenarioPrompt:
          'Legacy Hadoop uses **Apache Sqoop** every night to run `SELECT *` full-table dumps of a 3 TB operational Oracle/MySQL DB onto HDFS, overloading the OLTP DB for 4 hours every midnight. What modern GCP migration pattern eliminates Sqoop dumps?',
        options: [
          'Move Sqoop straight onto a GCE VM unchanged.',
          'Replace nightly full Sqoop pulls with **GCP Datastream** (serverless redo-log / binlog CDC) streaming continuous incremental changes straight to GCS/BigQuery—zero heavy OLTP `SELECT *` table scans and near-real-time freshness!',
          'Export Oracle to CSV via email.',
          'Run Sqoop every 15 minutes instead of nightly.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Sqoop pulls via JDBC tax primary DB CPU/IOPS heavily and scale poorly as tables hit terabytes. Log-based CDC (Datastream reading Oracle LogMiner/XStream or MySQL binlog, or Debezium) captures only committed deltas asynchronously with near-zero OLTP load.',
          whyOptionsFail: [
            'Lifts-and-shifts all OLTP load & 4-hour batch latency onto cloud.',
            'Verified: log-based CDC (Datastream) replaces heavy Sqoop JDBC dumps with low-impact incremental streams.',
            'Unscalable.',
            'Crashes the OLTP database completely!',
          ],
          interviewerFollowUp:
            'Wait: for an old legacy table in Oracle that **lacks a primary key** or has `LONG`/`CLOB` columns unsupported by certain CDC modes, what fallback handles incremental extract safely?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Banker’s Rounding (Half-to-Even) vs Half-Up Parity',
        scenarioPrompt:
          'During banking shadow validation between Python/Spark (`ROUND(2.5)`) and BigQuery SQL (`ROUND(2.5)`), penny reconciliation fails on `.5` midpoint cents! Why?',
        options: [
          'BigQuery `ROUND` on `NUMERIC` defaults to **half away from zero** (`2.5 -> 3`, `-2.5 -> -3`—unless `ROUND_HALF_EVEN` mode is passed!), whereas Python 3 `round(2.5)` and certain PySpark/Java modes use **Banker’s Rounding (half-to-even)** (`2.5 -> 2`, `3.5 -> 4`)!',
          'BigQuery truncates decimals randomly.',
          'Python 3 rounds `2.5` up to `4`.',
          'Rounding never differs across SQL/Python.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery supports explicit rounding modes (`ROUND(x, 2, "ROUND_HALF_EVEN")` vs `"ROUND_HALF_AWAY_FROM_ZERO"`), letting you align BigQuery penny rounding 100% with legacy COBOL/Java/Python financial ledgers!',
          whyOptionsFail: [
            'Verified: aligning explicit rounding modes (`ROUND_HALF_EVEN` vs `ROUND_HALF_AWAY_FROM_ZERO`) eliminates midpoint penny drift.',
            'BigQuery follows deterministic rounding.',
            'Python 3 `round(2.5)` returns `2` (half-to-even).',
            'Midpoint `.5` rounding differs famously across SQL/Python/Java engines.',
          ],
          interviewerFollowUp:
            'Why is checking **month-end / leap-year / FX conversion** edge cases during a migration shadow period just as critical as checking regular Tuesday runs?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Strangler Fig Phased Cutover vs Big Bang',
        scenarioPrompt:
          'A VP asks why you want a **3-phase Strangler Fig migration** (Domain-by-Domain behind canonical views) over 4 months instead of migrating all 800 Spark/Hive pipelines together and flipping everything on Day 120. What is your strongest engineering rationale?',
        options: [
          'Because Strangler Fig delivers early business ROI (migrating high-pain Mart #1 in week 4), bounds blast radius to 1 domain at a time, proves BigQuery cost/SLA assumptions in real prod early, and avoids an un-debuggable 800-pipeline big-bang pileup.',
          'Because BigQuery forbids loading more than 10 tables per month.',
          'Because Strangler Fig skips all testing.',
          'Because Terraform cannot deploy 800 tables.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Big-bang migrations accumulate silent schema/dialect debt for months and explode simultaneously on cutover weekend with impossible rollback. Strangler Fig cuts over one business domain/vertical slice end-to-end, validates real cost + parity, and shrinks risk exponentially.',
          whyOptionsFail: [
            'Verified: Strangler Fig reduces blast radius, delivers early value, and validates assumptions iteratively.',
            'BigQuery has no 10-table monthly cap.',
            'Strangler Fig relies heavily on continuous automated DVT validation.',
            'Terraform handles thousands of resources cleanly.',
          ],
          interviewerFollowUp:
            'Wait: during a Strangler Fig migration when **Mart A** is live in BigQuery and **Mart B** is still on-prem Teradata, how do cross-mart dashboards bridge the temporary gap cleanly?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Cross-System Bridge During Phased Migration',
        scenarioPrompt:
          'Follow-up: While Mart A (`Customers`) is live in BigQuery and Mart B (`Billing`) is still on-prem Hadoop/Oracle for 6 more weeks, how do executives run combined Customer + Billing reports without halting the phased rollout?',
        options: [
          'Maintain temporary **bridge syncs** (replicated lightweight dimension/mart snapshots synced via Storage Transfer / BigQuery -> GCS/Oracle or Datastream) behind unified BI semantic views (Looker/dbt), keeping one clean **System-of-Record owner** per table so no table is mutated in two places simultaneously!',
          'Allow both Oracle AND BigQuery to accept independent edits to `Customers` simultaneously without syncing.',
          'Tell executives to wait 6 weeks with broken reports.',
          'Merge screenshots manually in PowerPoint.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Never allow **bidirectional multi-master edits** on the same entity during migration! Assign clear single-writer ownership per domain (`Customers` owned by BigQuery -> read-only sync back if legacy needs it; `Billing` owned by Oracle -> CDC forward to BigQuery) while unified BI views switch over smoothly.',
          whyOptionsFail: [
            'Verified: single-writer ownership + temporary read-only bridge syncs prevent multi-master divergence during phased rollout.',
            'Multi-master concurrent writes create unresolvable conflict storms.',
            'Violates business continuity.',
            'Manual toil.',
          ],
          interviewerFollowUp:
            'Why is keeping **unidirectional** bridges (`Source Owner -> Replica`) vastly safer than bidirectional multi-master sync?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Oozie / Control-M Migration to Cloud Composer',
        scenarioPrompt:
          'A bank runs 1,200 **Apache Oozie** XML workflows tightly coupled to HDFS file polling and custom shell scripts. What is the clean modernization path rather than trying to install Oozie on GCP?',
        options: [
          'Convert Oozie XML DAG graphs to Python **Cloud Composer (Airflow)** DAGs (using automated Oozie-to-Airflow converter tooling + standard BigQuery/Dataproc/Dataflow operators and Deferrable GCS sensors), retiring brittle SSH/HDFS shell hops.',
          'Run Oozie inside BigQuery SQL.',
          'Convert every Oozie XML into a manual cron line on one VM.',
          'Use Pub/Sub without any DAG dependency engine.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Cloud Composer (Airflow) replaces Oozie with clean Python DAGs, native GCP operators (`BigQueryInsertJobOperator`, `DataprocSubmitJobOperator`), deferrable sensors, and automated observability—supported by Oozie-to-Airflow translation tooling.',
          whyOptionsFail: [
            'Verified: migrating Oozie XML -> Cloud Composer Python DAGs modernizes orchestration onto native GCP operators.',
            'BigQuery does not run Oozie.',
            'Single-VM cron creates a massive SPOF and loses DAG dependency graphs.',
            'Complex multi-step batch SLAs require DAG orchestration and backfill semantics.',
          ],
          interviewerFollowUp:
            'For the 400 pure-SQL Hive -> BigQuery transforms inside those Oozie workflows, should Composer call 400 raw `BigQueryInsertJobOperator` SQL files or invoke **dbt / Dataform**?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Historical Cold Backfill vs Live Cutover Order',
        scenarioPrompt:
          'You are cutting over a 5-year reporting mart (`2021–2026`) from Teradata to BigQuery. Should you wait until all 5 years (`100 TB`) finish backfilling before starting live shadow sync for `2026`, or start **live CDC/daily sync first** while backfilling `2021–2025` in parallel?',
        options: [
          'Start **live incremental sync (`2026+`) immediately** into BigQuery alongside parallel historical backfill (`2021–2025`)—making sure backfilled historical partitions never overwrite newer live CDC state via timestamp/partition boundaries!',
          'Freeze all 2026 live updates until 2021–2025 finishes 3 weeks later.',
          'Delete 2021–2024 completely.',
          'Run live sync and backfill into two unrelated projects and never join them.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Starting live incremental sync early establishes production stability and shadow validation on active 2026 data right away, while historical 2021–2025 backfills populate older partitions cleanly behind partition boundaries.',
          whyOptionsFail: [
            'Verified: parallel live CDC + partitioned historical backfill avoids stalling active testing while older years load.',
            'Delays shadow validation needlessly and piles up a massive new 3-week delta.',
            'Violates 5-year compliance retention.',
            'Needs unified querying in one mart.',
          ],
          interviewerFollowUp:
            'Wait: if a 2023 historical account was *updated* in 2026 while the backfill is still copying 2023’s snapshot, how does an `updated_at` guard on `MERGE` prevent the older 2023 backfill snapshot from overwriting the 2026 live update?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Legacy MapReduce Java Jobs -> Dataproc or Beam/SQL',
        scenarioPrompt:
          'You inherit 30 legacy Java **Hadoop MapReduce** jobs doing simple joins, filters, and aggregations over CSV/Avro. What is the **best-ROI** migration target on GCP?',
        options: [
          'Rewrite declarative joins/filters/aggs into **BigQuery SQL / Dataform** (or **PySpark on Dataproc Serverless** if complex procedural logic exists)—cutting 500-line Java MapReduce boilerplate down to 30 lines of maintainable SQL with 10x faster serverless execution!',
          'Run legacy Hadoop MapReduce 1.x unchanged on 100 static GCE VMs forever.',
          'Rewrite Java MapReduce into C++ CGI scripts.',
          'Convert MapReduce into Pub/Sub webhooks.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Lifting-and-shifting legacy Java MapReduce misses 90% of cloud value! Simple relational MapReduce jobs map straight to BigQuery SQL (`10x` cheaper/simpler), while complex custom-codec MapReduce maps cleanly to Dataproc Serverless Spark or Dataflow.',
          whyOptionsFail: [
            'Verified: modernize declarative MapReduce -> BigQuery SQL (or Spark/Dataflow for procedural logic).',
            'Keeps massive operational toil, HDFS NameNode risk, and slow disk-spill MapReduce overhead.',
            'Unmaintainable.',
            'Wrong paradigm.',
          ],
          interviewerFollowUp:
            'When *do* you temporarily lift-and-shift a complex Java Spark/Hadoop job straight onto **Dataproc** first (`Phase 1`) before refactoring (`Phase 2`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Validating Character Encodings & Line Endings on Migration',
        scenarioPrompt:
          'Moving legacy mainframe EBCDIC / Windows-1252 CSV files to cloud UTF-8 BigQuery tables causes corrupted customer names (`José` -> `Jos` or `JosÃ©`) and misaligned record counts due to `\r\n` vs `\n` or embedded `\0` null bytes! When must encoding normalization occur?',
        options: [
          'At the **very first Bronze ingestion boundary** (transcode EBCDIC/CP1252 -> canonical UTF-8, strip/validate `\0` null bytes cleanly, and verify byte/character parity before Parquet/BigQuery load).',
          'Inside Looker dashboards at query time.',
          'Wait until Gold tables exist and ignore replacement characters ``.',
          'BigQuery automatically guesses mainframe EBCDIC codepages.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Encoding corruption (`mojibake`) compounds irreversibly if UTF-8 and Latin-1 bytes get double-encoded downstream! Normalizing source codepages explicitly into clean UTF-8 at ingestion preserves customer names and avoids BigQuery load failures.',
          whyOptionsFail: [
            'Verified: explicit source-codepage-to-UTF-8 normalization at Bronze ingestion prevents irreversible mojibake.',
            'Double-encoded mojibake cannot be reliably repaired in BI.',
            'Silently corrupts customer PII and breaks joins on names.',
            'BigQuery expects UTF-8 or explicitly declared ISO-8859-1 on CSV loads (never EBCDIC).',
          ],
          interviewerFollowUp:
            'In COBOL/mainframe EBCDIC fixed-width files (`COMP-3` packed decimals!), why is converting fixed-width binary files in a specialized Dataflow parser **before** GCS CSV critical?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Consumer Cutover Behind Canonical Views (Zero Client Code Change)',
        scenarioPrompt:
          '200 Tableau workbooks, Python notebooks, and partner queries hit `prod_mart.*` tables. You want to flip consumers from Legacy-fed tables to New-GCP-fed tables cleanly—AND be able to **roll back in 5 seconds** if a subtle issue appears post-cutover! How?',
        options: [
          'Point all 200 consumers at a stable **Interface View / Alias Layer** (`prod_mart.v_orders` -> initially selecting `legacy.orders`). On cutover, run `CREATE OR REPLACE VIEW prod_mart.v_orders AS SELECT * FROM gcp_new.orders` (instant, zero-copy, 5-second rollback by flipping the view back!).',
          'Email 200 analysts to edit every Tableau workbook SQL manually at 9 AM.',
          'Drop the old tables immediately before creating new ones.',
          'Rename the GCP project ID on cutover morning.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Indirection via a stable **Presentation / View Layer** decouples physical table migrations from 200 downstream dashboards—giving atomic instant cutover and instant zero-downtime rollback if an anomaly surfaces.',
          whyOptionsFail: [
            'Verified: atomic view pointer swap enables zero-client-change cutover and 5-second rollback.',
            'Manual edits across 200 workbooks always miss reports and break rollback.',
            'Destroys rollback safety.',
            'Project IDs are immutable in GCP!',
          ],
          interviewerFollowUp:
            'Note: if `prod_mart.v_orders` was originally a **Materialized Table** queried via **BigQuery Storage Read API** (Spark/Python), why does flipping a table to a SQL `VIEW` break direct Storage Read API callers unless using **Table Snapshots / Clones / `ALTER` swap**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Decommissioning Checklist (Read Audit Logs First!)',
        scenarioPrompt:
          'Six weeks after cutting over to GCP BigQuery, finance wants to shut down the $80k/month legacy Teradata/Hadoop cluster. How do you verify with **100% certainty** that no forgotten shadow cron job or exec Excel ODBC macro is still querying Teradata?',
        options: [
          'Inspect legacy DB **Query Audit Logs (`DBC.QryLogV` / HiveServer2 audit / network firewall logs)** over 30+ days (covering month-end!) to identify active service accounts/IPs, migrate remaining stragglers, revoke write/read access (`read-only freeze` for 1 week as a scream test!), and only *then* take a final archival snapshot and power down.',
          'Unplug the Hadoop racks unannounced on Tuesday afternoon.',
          'Ask in a general Slack channel if anyone still uses Teradata.',
          'Delete all backups before shutting down.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'People forget legacy macros and monthly cron scripts! Querying 30+ days of DB query logs -> migrating stragglers -> running a 1-week **reversible read-only/revoked-permission "scream test"** -> archiving cold snapshots guarantees a zero-surprise shutdown.',
          whyOptionsFail: [
            'Verified: 30-day audit log sweep + reversible scream test + final archival snapshot ensures safe decommission.',
            'Breaks forgotten critical month-end regulatory feeds with messy recovery.',
            'Users rarely know which backend DB powers their Excel/BI connectors.',
            'Never destroy backups before final sign-off.',
          ],
          interviewerFollowUp:
            'Why is keeping a cold encrypted Parquet dump of the decommissioned legacy DB in **GCS Archive** for 1–7 years standard consulting hygiene even after shutting down Teradata?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling Timezone Shifts During On-Prem -> Cloud Cutover',
        scenarioPrompt:
          'Legacy on-prem Hadoop ran in `America/New_York` (`EST/EDT`) local server time, while GCP BigQuery/Dataflow runs strictly in **UTC**. Nightly reports shifted by 4–5 hours after cutover! What rule prevents timezone drift?',
        options: [
          'Store all event instants internally in **UTC `TIMESTAMP`**, explicitly attach source/store **IANA timezone strings** (`"America/New_York"`), and pass the explicit timezone to `DATE(ts, "America/New_York")` / `DATETIME(ts, tz)` in reporting views so DST shifts match legacy reports identically!',
          'Change GCP BigQuery server clocks to EST.',
          'Subtract a hardcoded `5 hours` (`INTERVAL 5 HOUR`) everywhere (breaks 8 months a year during Daylight Saving Time!).',
          'Store all timestamps as local strings without offsets.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Hardcoding `-5 hours` breaks during EDT (`-4 hours`)! Storing UTC instants + explicit IANA timezone names (`DATE(ts, "America/New_York")`) automatically honors historical and future Daylight Saving transitions cleanly.',
          whyOptionsFail: [
            'Verified: UTC `TIMESTAMP` storage + explicit IANA timezone conversion matches DST shifts exactly.',
            'BigQuery compute runs strictly in UTC.',
            'Fixed `-5h` is wrong by 1 hour from March to November!',
            'Offset-less local strings create ambiguous 1:30 AM duplicates on DST fall-back.',
          ],
          interviewerFollowUp:
            'What happens at **1:30 AM on Fall-Back Sunday** when clocks repeat `1:00–2:00 AM` if a legacy DB stored local `DATETIME` without UTC offset?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Handling Schema Naming / Reserved Keyword Collisions',
        scenarioPrompt:
          'Migrating legacy Hive/Oracle tables into BigQuery fails on column names like `order`, `group`, `date`, or `user` (or Hive columns starting with numbers). How do you handle reserved words cleanly in BigQuery?',
        options: [
          'Quote identifiers with backticks `` `order` `` during raw staging ingestion AND standardize clean unambiguous non-reserved column names (`order_id`, `event_date`, `user_key`) in Silver/Gold conformed models.',
          'Drop those columns permanently.',
          'Use double quotes `"order"` inside BigQuery SELECT (which makes `"order"` a string literal in GoogleSQL!).',
          'BigQuery has no reserved keywords.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In GoogleSQL, double quotes denote **string literals**, NOT column identifiers (`WHERE "group" = "A"` compares two strings!). Backticks `` `group` `` escape reserved words in raw reads while Silver renames them cleanly.',
          whyOptionsFail: [
            'Verified: backticks escape reserved identifiers on Bronze reads; rename cleanly in Silver.',
            'Drops required columns.',
            'Double quotes in GoogleSQL create string literals (`"order"` != column `order`)!',
            'GoogleSQL has standard SQL reserved words (`SELECT`, `GROUP`, `ORDER`, `STRUCT`, `ARRAY`).',
          ],
          interviewerFollowUp:
            'Wait: why is renaming reserved keywords cleanly in Silver far better than forcing every downstream analyst to type backticks `` `group` `` forever?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cost Comparison & TCO Justification for Migration',
        scenarioPrompt:
          'A skeptical CFO asks: *"Why spend 4 months migrating off our paid-off on-prem Hadoop cluster onto GCP BigQuery + Dataflow?"* Beyond cloud hype, what concrete engineering TCO arguments win the CFO?',
        options: [
          '1) Eliminating fixed peak-sized idle hardware + 3-year refresh CapEx via serverless per-query/autoscaling OpEx; 2) Removing NameNode/YARN/patch toil so DEs ship business features instead of babysitting hardware; 3) Unlocking real-time SLAs & unified BigQuery ML/Vector AI without data copies.',
          'Because BigQuery is always $0 forever.',
          'Because SQL doesn’t exist on Hadoop.',
          'Because moving to cloud automatically fixes bad SQL logic.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Peak-provisioned on-prem clusters sit at ~20–30% average utilization while draining SRE/DE hours on HDFS upgrades, failed disks, and SLA firefighting. Serverless cloud elasticity + reduced ops toil + AI readiness drives real TCO ROI.',
          whyOptionsFail: [
            'Verified: peak-vs-average elasticity, reduced ops toil, and AI/streaming enablement form real TCO ROI.',
            'Cloud requires active FinOps governance (unbounded queries cost real money!).',
            'Hive/Spark SQL run on Hadoop.',
            'Poorly written queries still waste slots/money in the cloud until tuned.',
          ],
          interviewerFollowUp:
            'And honestly for the CFO: under what scenario could lifting-and-shifting an always-on 100%-utilized Spark job onto static 24/7 cloud VMs actually cost **MORE** than on-prem unless modernized?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Validating Non-Deterministic Legacy Logic During Parity',
        scenarioPrompt:
          'During Hive-to-BigQuery parity testing, 99.9% of rows match, EXCEPT 0.1% differ on `latest_status` because the legacy Hive query used `ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY updated_date)` where two updates occurred on the **same `DATE`** with no timestamp/tiebreaker! How do you resolve parity?',
        options: [
          'Recognize the legacy Hive query was **non-deterministic** (arbitrary shuffle order on ties!): add a deterministic tiebreaker (`ORDER BY updated_ts DESC, seq_id DESC`) in BigQuery, verify with business stakeholders which winner is correct, and document the deliberate determinism improvement in parity sign-off!',
          'Add `RAND()` in BigQuery until 100% of rows randomly match Hive’s accidental run.',
          'Hide those 0.1% rows from DVT.',
          'Switch BigQuery back to Hive.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Shadow parity frequently uncovers hidden **bugs or non-determinism** in the legacy warehouse! Never chase accidental hash-order noise; document the root cause, enforce a deterministic tiebreaker (`seq_id`), and get stakeholder sign-off.',
          whyOptionsFail: [
            'Verified: document legacy non-determinism, fix with a deterministic tiebreaker, and sign off explicitly.',
            'Impossible and perpetuates flaky data.',
            'Hiding discrepancies erodes CFO/auditor trust.',
            'Wrong direction.',
          ],
          interviewerFollowUp:
            'What other common legacy bug does DVT shadow testing frequently expose (hint: duplicated joins or silent `NOT IN` drops in old SQL)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dual-Run Reconciliation Drift Investigation',
        scenarioPrompt:
          'After fixing code bugs, your GCP Dataflow pipeline and legacy Flume pipeline STILL differ by `0.05%` on daily totals (`GCP has MORE rows than legacy Flume!`). Before assuming GCP duplicated rows, what should you check?',
        options: [
          'Check whether **GCP’s higher count is actually the TRUE count** because legacy Flume silently dropped bursts during peak traffic or suffered un-deduped/missed late files—verify against **raw upstream OLTP source counts** as the ultimate ground truth!',
          'Immediately delete 0.05% of rows in GCP to match Flume.',
          'Assume Dataflow always duplicates 0.05%.',
          'Stop running reconciliation.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Never treat a buggy legacy system blindly as infallible ground truth! Always triangulate discrepancies (`Source OLTP vs Legacy vs Cloud`)—often the cloud pipeline exposes silent drops that the legacy system suffered for years.',
          whyOptionsFail: [
            'Verified: triangulate against upstream OLTP ground truth rather than blindly assuming legacy was lossless.',
            'Corrupts accurate cloud data.',
            'Dataflow with Storage Write API committed streams is deterministic.',
            'Abandons validation.',
          ],
          interviewerFollowUp:
            'What if triangulation shows BOTH legacy AND cloud missed 10 rows compared to Source OLTP?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cutover Runbook & Go/No-Go Checklist',
        scenarioPrompt:
          'You are 48 hours away from production cutover for a critical banking pipeline. Which item belongs as a hard **Go / No-Go blocker** in your Cutover Runbook?',
        options: [
          'Consecutive green DVT parity runs (`>= 7–14 days`, covering a weekend/month-end), verified FinOps cost alerts + quotas, validated VPC-SC/IAM/CMEK permissions, tested PagerDuty/Cloud Monitoring alerts, and a **timed, rehearsed rollback procedure**.',
          'Only checking that `SELECT 1` succeeds in BigQuery.',
          'Deleting Terraform state so nobody changes anything.',
          'Waiting until post-cutover Monday to test Looker permissions.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Production cutover readiness requires proving data parity, security/IAM access for every consumer role, FinOps guardrails, active on-call alerting, and a rehearsed rollback plan *before* flipping live traffic.',
          whyOptionsFail: [
            'Verified: parity streak, security, FinOps, alerting, and rehearsed rollback form a production Go/No-Go gate.',
            'Proves nothing about pipelines or permissions.',
            'Breaks future IaC management.',
            'Causes an immediate Monday morning executive outage.',
          ],
          interviewerFollowUp:
            'If a P1 data discrepancy surfaces **3 hours after cutover**, what single pre-tested step lets you execute rollback calmly without losing the 3 hours of new data generated post-cutover?',
        },
      },
    ],
  }),
  buildMcqSet({
    id: 'mcq-sysdesign-04',
    setNumber: 20,
    trackId: 'sysdesign',
    trackSetIndex: 4,
    title: 'Sync vs Async Serving, Hot-Cold Tiering, Multi-Region DR & Cost Guardrails',
    focusSummary: 'RPO/RTO disaster recovery, active-active vs active-passive multi-region data, sync REST vs async CQRS/CDC, and storage/compute FinOps.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains how Staff/Consulting Data Engineers balance availability (RTO/RPO), cross-region cost, and serving latency.',
        explanation:
          'Enterprise clients often ask for "active-active multi-region zero-RPO analytics everywhere with sub-10ms latency and lowest cost"—an impossible triangle without smart architectural trade-offs. You must pick the right serving boundary (Sync REST/Bigtable vs Async Pub/Sub/BigQuery), design realistic RPO/RTO disaster recovery, and enforce hard FinOps cost guardrails.',
        keyTerms: [
          {
            term: 'RPO (Recovery Point Objective)',
            definition: 'Maximum acceptable data loss measured in time (e.g. `RPO = 0` means zero lost committed transactions; `RPO = 15 min` means up to 15 min of recent events may need upstream replay).',
          },
          {
            term: 'RTO (Recovery Time Objective)',
            definition: 'Maximum acceptable downtime duration before pipelines/queries must resume serving after a full regional outage (e.g. `RTO = 1 hour`).',
          },
          {
            term: 'CQRS (Command Query Responsibility Segregation)',
            definition: 'Separating operational write paths (OLTP Cloud SQL/Spanner) from optimized read/analytical projections (Bigtable/Elasticsearch/BigQuery) synced asynchronously via CDC/events.',
          },
          {
            term: 'Dual-Region vs Multi-Region Replication',
            definition: 'Storing redundant copies across 2+ regions (`US` multi-region or BigQuery Cross-Region Dataset Replication) to survive a total single-region cloud outage.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Illustrates how RPO/RTO requirements drive regional topology and cost choices on GCP.',
        title: 'Designing Regional DR for a Tier-1 Analytics Platform (RPO <= 15m, RTO <= 1h)',
        input: 'Primary warehouse in `asia-south1` (Mumbai), 300 TB BigQuery + Dataflow + Composer. Requirement: survive full `asia-south1` outage (`RPO <= 15m, RTO <= 1h`).',
        transformation:
          '1) Use **Dual-Region GCS (`asia-south1` + `asia-south2` Hyderabad)** or Cross-Region Replication for raw Bronze + BigQuery datasets (BigQuery Cross-Region Replication async replicates datasets to `asia-south2`). 2) Pre-provision Terraform + Dataflow Flex Templates + standby Composer in `asia-south2` (warm passive) to spin up within 15–30 minutes.',
        output: 'Meets RPO <= 15m & RTO <= 1h without paying 2x active-active Dataflow/Composer compute 24/7!',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides clear architecture rules for serving boundaries, DR planning, and cloud FinOps governance.',
        steps: [
          {
            stepTitle: 'Step 1: Never Put BigQuery in a Synchronous User-Facing Write/Checkout Path',
            detail: 'Checkout/payments write synchronously to Spanner/Cloud SQL (<20ms) and emit events asynchronously via Pub/Sub/CDC to BigQuery.',
          },
          {
            stepTitle: 'Step 2: Match Multi-Region Strategy to True Business RPO/RTO',
            detail: 'True `RPO=0` global OLTP needs Cloud Spanner multi-region; analytical warehouses almost always use **Async Cross-Region Replication + Warm-Passive Compute** (`RPO ~15m, RTO ~1h`) to avoid 2x continuous compute bills.',
          },
          {
            stepTitle: 'Step 3: Tier Hot-Warm-Cold Storage by Access Frequency',
            detail: 'Hot operational KV (`<10ms` -> Bigtable/Redis), Warm SQL analytics (`90d -> Long-Term BQ 50% off`), Cold compliance archive (`GCS Coldline/Archive`).',
          },
          {
            stepTitle: 'Step 4: Layer FinOps Guardrails (Quotas, Reservations, Billing Alerts, Labels)',
            detail: 'Enforce per-user daily byte limits, Editions `max_slots`, dataset table expiration, and team `cost_center` job labels.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Helps you push back constructively on over-engineered client demands and propose pragmatic architectures.',
        clarifyingChecks: [
          'What is the actual cost of 1 hour of analytics downtime vs paying 2x continuous active-active compute?',
          'Do compliance rules (India RBI / EU GDPR) restrict *which* secondary region can hold DR replicas (`asia-south2` Hyderabad vs `us-central1`)?',
          'Which APIs require synchronous read-after-write vs eventual 2-second CQRS consistency?',
        ],
        baselineToOptimal:
          'Baseline provisions duplicate 24/7 active-active clusters across continents for internal BI dashboards (2x cost + split-brain complexity) or keeps everything single-zone with 0 backups. Optimal uses Dual-Region storage + BigQuery Cross-Region Replication + IaC standby compute + CQRS async decoupling.',
        commonTraps: [
          'Deploying DR replica for an Indian bank in `US` multi-region—violating RBI/DPDP domestic residency (must use `asia-south1` Mumbai + `asia-south2` Hyderabad!).',
          'Forgetting **Terraform IaC & Docker images** must ALSO be replicated multi-region (if `asia-south1` Artifact Registry / GCS state bucket goes down, standby Dataflow cannot pull Docker images unless Artifact Registry is multi-region or replicated!).',
          'Running synchronous `bigtable`/`bigquery` reads sequentially inside microservices without timeouts/circuit breakers.',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Synchronous vs Asynchronous CQRS Boundary',
        scenarioPrompt:
          'A product manager asks your data team to add a **synchronous REST check into BigQuery** inside the checkout service (`POST /checkout`) to verify a user’s 90-day lifetime spend before approving promo codes. Checkout SLA is `<150ms p99` at `5,000 QPS`! Why should you push back and what replaces it?',
        options: [
          'Calling BigQuery synchronously from `5,000 QPS` checkout spikes BigQuery concurrency slots and blows `<150ms p99`! Instead, have an **async Dataflow/Continuous Query pipeline pre-compute `lifetime_spend_90d` into Cloud Bigtable / Memorystore Redis** (`<5ms` read with stale-safe fallback).',
          'Put `SELECT SUM(amount)` inside Cloud SQL primary with no index.',
          'Increase checkout API timeout to 30 seconds.',
          'Run BigQuery `EXPORT DATA` on every user checkout click.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Separating analytical computation (BigQuery/Dataflow writing asynchronously) from sub-10ms operational serving (Memorystore Redis / Bigtable) via CQRS keeps checkout fast, cheap, and immune to BigQuery slot spikes.',
          whyOptionsFail: [
            'Verified: CQRS async pre-aggregation into Redis/Bigtable serves 5,000 QPS at <5ms without risking checkout SLAs.',
            'Full 90-day scans on OLTP Cloud SQL primary at 5,000 QPS melts the transactional database!',
            'Kills checkout conversion.',
            'Catastrophically slow.',
          ],
          interviewerFollowUp:
            'What happens in that Redis/Bigtable lookup if a user places **two** back-to-back orders within 500 milliseconds before the async stream finishes updating Redis?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Active-Active vs Warm-Passive Multi-Region DR Cost',
        scenarioPrompt:
          'An internal retail BI & analytics team asks for **Active-Active Multi-Region** BigQuery + Dataflow + Composer running live in both `us-central1` and `us-east4`, with `RPO = 0` and `RTO = 0`, even though BI tolerates 30-minute delays during rare region failures. How do you guide them cleanly?',
        options: [
          'Explain the 2x+ compute cost and split-brain CDC merge complexity of Active-Active streaming, and propose **BigQuery Cross-Region Dataset Replication** (async `RPO ~15m`) + **Dual-Region GCS Bronze** + **Terraform-ready Warm-Passive Dataflow/Composer** in `us-east4` (`RTO ~30m`) at a fraction of the cost!',
          'Build Active-Active dual-write everywhere blindly without mentioning cost.',
          'Skip DR completely and keep 1 single zone (`us-central1-a`).',
          'Manually FTP CSV backups once a month.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'True Active-Active streaming analytics duplicates 100% of Dataflow/Composer compute and risks duplicate/divergent IDs across regions. For analytics (`RPO ~15m, RTO ~30m`), async storage/dataset replication + IaC warm-standby compute saves >45% while covering regional outages.',
          whyOptionsFail: [
            'Verified: consulting judgment matches RPO/RTO to business tolerance—async replication + IaC warm standby saves >45% vs Active-Active.',
            'Over-engineers cost & split-brain complexity unnecessarily.',
            'Single-zone fails even normal single-zone hardware/maintenance incidents.',
            'Loses 30 days of data.',
          ],
          interviewerFollowUp:
            'Wait: during a real failover to `us-east4`, what happens if your **Terraform `.tfstate` bucket** and **Dataflow Docker images** only lived in single-region `us-central1`?!',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Data Residency in Disaster Recovery Regions',
        scenarioPrompt:
          'An Indian fintech governed by RBI localization rules runs primary BigQuery + GCS in `asia-south1` (**Mumbai**). Someone sets the DR backup destination to `US` multi-region for extra safety. Why does Legal halt the launch?',
        options: [
          'RBI/DPDP mandates Indian financial data remain physically inside Indian borders! Replicate within domestic regions (**`asia-south1` Mumbai -> `asia-south2` Hyderabad**) using BigQuery Cross-Region Replication and Org Policy `constraints/gcp.resourceLocations`.',
          '`US` multi-region costs more per TB.',
          'BigQuery cannot replicate from Asia to US.',
          'Mumbai has no disaster recovery options.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Disaster recovery replicas MUST obey the exact same sovereign data-residency boundaries as primary data! Pairing Mumbai (`asia-south1`) with Hyderabad (`asia-south2`) achieves 500+ km geographic separation completely inside India.',
          whyOptionsFail: [
            'Verified: DR replicas must remain within sovereign borders (`asia-south1` <-> `asia-south2`) enforced via Org Policies.',
            'Legal objection is regulatory residency, not unit pricing.',
            'Cross-continent replication works technically, just illegally for RBI-regulated PII.',
            '`asia-south2` (Delhi/Hyderabad—specifically Hyderabad is `asia-south2`!) provides domestic multi-region DR.',
          ],
          interviewerFollowUp:
            'Beyond BigQuery & GCS data, which **other** logs/telemetry (Cloud Logging, Error Reporting, Vertex AI endpoints, KMS keys) could accidentally leak PII outside `asia-south1`/`asia-south2` if left `global`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Hot-Warm-Cold Data Tiering Economics',
        scenarioPrompt:
          'You store 1 PB of security telemetry over 7 years: `0–30 days` needs sub-second dashboard queries (`Hot`), `31–365 days` needs ad-hoc SQL investigations (`Warm`), and `1–7 years` is untouched except rare legal subpoenas (`Cold`). Optimal GCP tiering?',
        options: [
          'Keep `0–30 days` in BigQuery Active Storage (with BI Engine / MVs for sub-second speed); `31–365 days` stays partitioned untouched in BigQuery -> automatically drops 50% to **Long-Term Storage** after 90d; export `>1 year` partitions to **GCS Archive** (`$0.0012/GB-mo`) with `expire` partition rules in BigQuery.',
          'Keep all 1 PB inside Memorystore Redis.',
          'Move `0–30 days` into GCS Archive immediately.',
          'Keep all 1 PB in Cloud Spanner.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Tiering storage by actual access pattern matches price to latency: BI Engine + Active BQ (`Hot`) -> untouched Long-Term BQ (`Warm`, 50% off automatically) -> GCS Archive (`Cold`, ~10x cheaper than BQ active storage for multi-year legal retention).',
          whyOptionsFail: [
            'Verified: BI Engine/Active BQ -> Long-Term BQ -> GCS Archive optimizes TCO across 7-year lifecycles.',
            '1 PB in Redis would cost millions per month!',
            'GCS Archive charges high retrieval fees on hot daily queries.',
            '1 PB in Spanner OLTP costs ~20–30x more than BigQuery/GCS.',
          ],
          interviewerFollowUp:
            'If a legal subpoena arrives asking for 3 weeks of data from **Year 4** sitting in GCS Archive, how do you query it cheaply without restoring the whole 1 PB?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Thundering Herd Cache Stampede on Hot Key Expiry',
        scenarioPrompt:
          'Your Redis/Memorystore serving cache caches the output of an expensive 15-second BigQuery aggregation (`top_trending_products`) with a `60-second` TTL. Every 60 seconds when that key expires, 2,000 concurrent API pods miss Redis simultaneously and hammer BigQuery with **2,000 identical queries** (**Cache Stampede**)! Fix?',
        options: [
          'Never refresh hot global caches synchronously on user request! Refresh proactively via a **background scheduled worker** (`every 45s` updating Redis before the `120s` TTL expires), OR use **singleflight / distributed mutex lock + stale-while-revalidate**!',
          'Lower Redis TTL to `1 second`.',
          'Remove Redis completely and send all 2,000 queries/min directly to BigQuery.',
          'Disable BigQuery caching.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Proactive background cache warming (refreshing every 45s while keeping TTL at 120s) or singleflight coalescing ensures at most **1** refresh query runs instead of 2,000 simultaneous stampeding user requests.',
          whyOptionsFail: [
            'Verified: background cache refresh or singleflight lock + stale-while-revalidate eliminates cache stampedes.',
            'Triggers stampedes 60x more often!',
            'Overloads BigQuery slots.',
            'BigQuery query cache wouldn’t prevent 2,000 simultaneous un-cached misses when underlying tables mutate.',
          ],
          interviewerFollowUp:
            'Wait: if 500 **per-user** cache keys were populated at boot time with identical `TTL = 3600s`, how does adding **random jitter (`3600 + rand(-300, +300)`)** prevent synchronized expiration spikes?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling Upstream API Outage Gracefully (Circuit Breaker)',
        scenarioPrompt:
          'Your Dataflow enrichment pipeline calls an external Fraud Scoring REST API. The external API starts returning `500` after hanging for 30 seconds per request. Without a **Circuit Breaker**, all Dataflow threads freeze for 30s retrying, backing up Pub/Sub by millions of messages! How does a Circuit Breaker help?',
        options: [
          'When failure rate exceeds e.g. 50% over 100 calls, the Circuit Breaker trips **OPEN**—immediately short-circuiting calls in `<1ms` (either routing events to a degraded fallback/retry topic or pausing cleanly) instead of tying up worker threads in 30-second timeouts, periodically testing 1 probe (**HALF-OPEN**) to recover!',
          'Circuit breakers shut down GCP billing.',
          'Circuit breakers increase timeout from 30s to 300s.',
          'Circuit breakers drop all messages permanently.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Failing fast when a downstream dependency is confirmed dead prevents cascading thread starvation and resource exhaustion—and routing to a retry/DLQ side topic lets healthy pipelines isolate blast radius until the half-open probe confirms recovery.',
          whyOptionsFail: [
            'Verified: Closed -> Open (fail-fast/side-route) -> Half-Open probe stops 30s thread-pool exhaustion.',
            'Software resilience pattern, not billing control.',
            'Longer timeouts worsen thread exhaustion.',
            'Good implementations side-route to retry buffers rather than dropping.',
          ],
          interviewerFollowUp:
            'When the external API recovers and transitions the breaker back to **CLOSED**, why shouldn’t your retry topic dump 5M backlogged events back at 100k req/s all at once?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Cost Attribution & Chargeback Labels',
        scenarioPrompt:
          'Finance asks which business unit (Marketing, Risk, Logistics, or ML Research) drove 65% of last month’s $90k BigQuery + Dataflow bill. Right now everything runs in one shared project with zero labels. How do you make future bills 100% attributable?',
        options: [
          'Enforce structured GCP **Labels** (`team`, `env`, `pipeline`, `cost_center`) on every BigQuery job, reservation, GCS bucket, Dataproc cluster, and Dataflow job via Terraform/CI, export Cloud Billing to BigQuery, and surface per-team FinOps dashboards.',
          'Guess percentages based on employee headcount.',
          'Print invoices and inspect manually.',
          'Labels only apply to Compute Engine disks.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Mandatory IaC/CI labels combined with GCP Billing Export to BigQuery + `INFORMATION_SCHEMA.JOBS` break down exact storage, slot, and Dataflow cost per team and even per individual Airflow DAG!',
          whyOptionsFail: [
            'Verified: mandatory `team`/`pipeline`/`env` labels + Cloud Billing BigQuery Export enable automated chargeback/showback.',
            'Inaccurate and hides runaway queries.',
            'Manual guesses lack per-job granularity.',
            'BigQuery jobs, datasets, Dataflow, Dataproc, and GCS all support key-value labels.',
          ],
          interviewerFollowUp:
            'Notice BigQuery **Billing Export** attributes *storage* and *reservations* cleanly, whereas **per-query team chargeback inside a shared On-Demand/Slot pool** needs `INFORMATION_SCHEMA.JOBS`—why?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Read-After-Write Consistency in Async Pipelines',
        scenarioPrompt:
          'A customer updates their shipping address in an e-commerce app (`Cloud SQL`) and immediately loads their "Recent Activity Analytics" page powered by an async CDC -> BigQuery pipeline (`15-second` lag), complaining their edit "disappeared"! How do you fix UX without making OLTP synchronous with BigQuery?',
        options: [
          'Render immediate user-profile mutations straight from the operational OLTP store/cache (or optimistic client state + read-your-writes session sticky read) while keeping heavy cross-user historical aggregations asynchronous in BigQuery.',
          'Block the user’s Save button for 15 seconds until BigQuery commits.',
          'Migrate the entire e-commerce transactional DB into BigQuery.',
          'Disable the Analytics page permanently.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'User-scoped read-your-own-writes belong on the OLTP/Redis operational tier (`<10ms`), keeping asynchronous BigQuery strictly for fleet-wide analytics rather than blocking transactional UX.',
          whyOptionsFail: [
            'Verified: serve user’s own latest mutations from OLTP/cache while BigQuery serves async fleet analytics.',
            '15-second UI freezes kill user experience.',
            'BigQuery is not an OLTP transaction DB.',
            'Unnecessary.',
          ],
          interviewerFollowUp:
            'What if the dashboard genuinely mixes live today’s user orders (OLTP/Spanner) with 3-year historical aggregates (BigQuery)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Multi-Tenant Isolation (Shared vs Dedicated Storage/Compute)',
        scenarioPrompt:
          'Your B2B SaaS platform serves **10,000 SMB customers** plus **5 Fortune-500 enterprise clients** (who demand CMEK keys and noisy-neighbor isolation). Creating 10,005 separate GCP projects & BigQuery datasets hits project/table limits and ops chaos! Optimal multi-tenant layout?',
        options: [
          '**Tiered Isolation (Silo + Pool Hybrid)**: house all 10,000 SMBs in **shared multi-tenant tables** (`CLUSTER BY tenant_id` + BigQuery Row Access Policies for strict row isolation + shared pool slots), while provisioning **dedicated CMEK datasets/reservations** ONLY for the 5 enterprise clients!',
          'Create 10,005 separate GCP projects and 10,005 Airflow instances.',
          'Put all 5 Fortune-500 CMEK tenants and 10k SMBs in one un-isolated public table with `WHERE tenant_id` in frontend JS.',
          'Run 10,005 separate Dataflow clusters 24/7.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Pure silo (10,005 isolated stacks) bankrupts ops and hits GCP project/API quotas; pure pool violates enterprise CMEK/noisy-neighbor SLAs. A Silo-for-Enterprise + Pool-with-Row-Access-Policies-for-SMB hybrid gives both operational sanity and enterprise compliance.',
          whyOptionsFail: [
            'Verified: Pool (CLUSTER BY tenant_id + Row Access Policies) for 10k SMBs + Silo (dedicated CMEK/reservations) for Enterprise.',
            'Explodes IAM, Terraform, Composer, and quota limits.',
            'Frontend JS `WHERE` is zero security and fails CMEK requirements.',
            'Costs hundreds of thousands/month in idle Dataflow VMs.',
          ],
          interviewerFollowUp:
            'In the shared 10,000-SMB pool table, how do you prevent **1 noisy SMB tenant** running huge BI exports from starving slots for the other 9,999 SMBs?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Data Contracts & CI Breaking-Change Gates',
        scenarioPrompt:
          'Upstream backend devs treat analytics schemas as an afterthought—renaming Postgres columns or changing JSON enums in app PRs that break Gold dashboards silently downstream! What organizational + technical mechanism stops upstream surprises?',
        options: [
          'Publish versioned **Data Contracts** (YAML/Protobuf/dbt Model Contracts in a shared repo) with CI schema-diff checks + **CODEOWNERS** requiring DE approval before breaking upstream table/topic schema changes merge!',
          'Tell backend devs never to deploy code again.',
          'Fix broken dashboards manually every Monday morning.',
          'Read only raw unstructured strings everywhere.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Data Contracts shift schema governance left into producer CI/CD pipelines—catching breaking column renames, nullability changes, or type shifts at PR review time *before* deployment.',
          whyOptionsFail: [
            'Verified: Data Contracts + CI compatibility checks + CODEOWNERS shift schema safety left into producer PRs.',
            'Blocks product velocity unnecessarily.',
            'Creates chronic P1 firefighting.',
            'Breaks analytical reliability and query efficiency.',
          ],
          interviewerFollowUp:
            'Inside **dbt**, what happens when you add `contract: { enforced: true }` on a Gold table model if an upstream PR accidentally drops or retypes a column?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cross-Region Latency vs Central Analytics Trade-off',
        scenarioPrompt:
          'A global company operates OLTP apps in `US`, `EU`, and `APAC` (for `<50ms` user checkout), and asks where to locate their **analytics warehouse**. Why do they usually replicate anonymized/non-PII aggregates to one central warehouse—EXCEPT when strict regional law forbids export?',
        options: [
          'Joining global cross-region datasets in BigQuery requires **dataset co-location in one region** (`US` or `EU`); when GDPR/DPDP forbids moving raw EU/India PII centrally, **federated/regional marts + BigQuery Omni / de-identified aggregate replication** keep raw PII regional while sharing safe global KPIs centrally!',
          'BigQuery can join `US` + `EU` + `APAC` raw tables directly in one query with zero replication.',
          'Latency matters identically for 10ms checkout and 2-hour overnight BI.',
          'Moving 500 TB across continents every hour is completely free.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery queries require single-region locality. Keeping raw PII strictly inside sovereign regional warehouses (`EU`, `asia-south1`) and replicating only aggregated/de-identified KPIs (or querying via BigQuery Omni) satisfies both privacy laws and global executive rollups.',
          whyOptionsFail: [
            'Verified: regional raw PII isolation + central anonymized/aggregated KPIs (or Omni) balances compliance and global BI.',
            'BigQuery rejects cross-location joins.',
            'OLTP needs <50ms regional locality; BI tolerates async cross-region replication.',
            'Cross-region intercontinental network egress/replication has real cost.',
          ],
          interviewerFollowUp:
            'When replicating anonymized KPI tables from `EU` and `asia-south1` into a central `US` reporting hub, why must you avoid sending **small-cell counts** (`count = 1` in a tiny village) that allow re-identification?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Choosing BigQuery vs Cloud SQL vs Firestore vs Bigtable',
        scenarioPrompt:
          'Quick GCP storage selector: match **(1) 200 TB ad-hoc SQL analytics**, **(2) 500k writes/sec IoT time-series `<10ms` reads**, and **(3) 50 TB ACID relational ERP orders across regions**.',
        options: [
          '(1) **BigQuery**, (2) **Cloud Bigtable**, (3) **Cloud Spanner**.',
          '(1) Cloud SQL, (2) BigQuery, (3) Firestore.',
          '(1) Bigtable, (2) Cloud Spanner, (3) GCS CSV.',
          '(1) Memorystore, (2) BigQuery, (3) Bigtable.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery excels at multi-TB columnar OLAP SQL; Bigtable excels at high-throughput `<10ms` NoSQL time-series/KV; Cloud Spanner excels at globally scalable ACID relational SQL.',
          whyOptionsFail: [
            'Verified: BigQuery (OLAP), Bigtable (high-QPS NoSQL/IoT), Spanner (global ACID SQL).',
            'Cloud SQL doesn’t scale 200 TB OLAP; BigQuery can’t serve 500k/s `<10ms`.',
            'Bigtable lacks ad-hoc SQL OLAP.',
            '200 TB in Redis Memorystore is wildly impractical.',
          ],
          interviewerFollowUp:
            'Where does **AlloyDB for PostgreSQL** fit compared to standard **Cloud SQL Postgres** and **Cloud Spanner**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling Poisonous Skewed Tenant in Multi-Tenant Pipeline',
        scenarioPrompt:
          'In your shared Dataflow streaming pipeline processing 5,000 tenants, **Tenant #404** suddenly launches a poorly coded loop flooding 100x normal traffic (`500k events/sec`), consuming 100% of Dataflow workers and stalling SLAs for the other 4,999 tenants! Architectural fix?',
        options: [
          'Implement **edge rate-limiting / tenant quotas** (`429 Too Many Requests` per `tenant_id`) at the API Gateway AND **separate noisy/VIP tenants onto isolated Pub/Sub topics + dedicated Dataflow pipelines** ("Shuffle Sharding / Noisy-Neighbor Isolation").',
          'Shut down the entire shared pipeline for all 5,000 tenants.',
          'Drop `tenant_id` from all events.',
          'Increase Pub/Sub retention to 31 days without rate-limiting.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Protecting multi-tenant pipelines requires perimeter rate limits per tenant (`429` + token bucket) plus dynamic/tiered isolation (moving runaway or massive tenants to isolated topics/pipelines) so 1 buggy tenant never degrades 4,999 healthy neighbors.',
          whyOptionsFail: [
            'Verified: edge per-tenant quotas + topic/pipeline isolation prevent noisy-neighbor outages.',
            'Punishes 4,999 healthy customers.',
            'Destroys multi-tenant isolation and billing.',
            'Dataflow still gets drowned by Tenant #404 inside the shared subscription.',
          ],
          interviewerFollowUp:
            'What is **Shuffle Sharding** in multi-tenant isolation, and why does it contain noisy-neighbor blast radius across shared worker pools?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'BigQuery On-Demand vs Flat/Editions FinOps Crossover',
        scenarioPrompt:
          'Your analytics team currently pays **$45,000/month** on BigQuery On-Demand (`$6.25/TB` scanned -> ~7.2 PB/month scanned), mostly from 15 heavy ETL jobs + repetitive Looker queries hitting wide tables. Why could switching to **BigQuery Editions (Autoscaling + 1-yr/3-yr Baseline Commitment)** cut their bill by 40–60%—and when could it actually cost **MORE**?',
        options: [
          'When queries scan massive bytes cleanly (`SELECT col` on wide 50 TB tables) with low CPU complexity, slots finish fast so Editions costs far less than `$6.25/TB`; HOWEVER, if analysts run CPU-intensive **cross-joins, nested regexes, or JS UDFs** on small tables, Editions bills high slot-hours where On-Demand was nearly free! Audit `total_slot_ms` vs `total_bytes_billed` in `INFORMATION_SCHEMA.JOBS` first!',
          'Editions is always free after 1 TB.',
          'On-Demand charges per slot-hour, not TB.',
          'Editions disables query caching.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'The On-Demand vs Editions decision depends strictly on your workload’s **Slot-ms-to-TB ratio**! Auditing `INFORMATION_SCHEMA.JOBS` (`total_slot_ms` vs `total_bytes_billed`) lets you simulate exact Editions cost before migrating billing models.',
          whyOptionsFail: [
            'Verified: high-bytes/low-CPU wins big on Editions; low-bytes/high-CPU (UDFs/regex/cross-joins) can cost more on Editions—always simulate via `INFORMATION_SCHEMA.JOBS`.',
            'Never free above baseline.',
            'Reversed: On-Demand charges per TB scanned; Editions charges per slot-hour.',
            'Query caching works in both.',
          ],
          interviewerFollowUp:
            'Even better: since GCP lets you assign **different billing models per project** (`ON_DEMAND` vs `EDITIONS` Reservation), how can an org put heavy high-TB ETL in an Editions project while keeping spiky low-byte UDF research in On-Demand?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'GCS Dual-Region vs Multi-Region Cost & Latency',
        scenarioPrompt:
          'You store 500 TB of Spark Parquet intermediate datasets read by Dataproc & BigQuery inside **`us-central1`**. Someone created the GCS bucket as `US` Multi-Region instead of `us-central1` Single-Region (or `NAM4` Dual-Region). What hidden cost & latency penalty occurs?',
        options: [
          'Multi-region (`US`) costs ~30% more per GB-month than single-region (`us-central1`) AND cross-region reads between compute in `us-central1` and multi-region objects trigger inter-region network latency/charges if not co-located!',
          'Multi-region buckets cannot be read by BigQuery.',
          'Single-region buckets have zero redundancy (1 single hard drive).',
          'Multi-region automatically replicates to Europe and Asia too.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Even a single-region GCS bucket (`us-central1`) stores data redundantly across **multiple zones** (`99.999999999%` 11-nines durability!) at lower cost and maximum compute co-location speed. Only pay for Dual-Region (`NAM4`) or Multi-Region (`US`) when true regional-outage DR or global access requires it.',
          whyOptionsFail: [
            'Verified: multi-region costs ~30% more and adds cross-region read latency/network cost if mismatched with compute.',
            'BigQuery multi-region `US` reads `US` GCS buckets cleanly.',
            'Single-region GCS already replicates synchronously across >= 2–3 availability zones (11-nines durability)!',
            '`US` multi-region stays strictly inside the United States.',
          ],
          interviewerFollowUp:
            'Notice **BigQuery `US` Multi-Region** vs **GCS `us-central1` Single-Region**: why does BigQuery reject loading/external-querying a `us-central1` bucket from an `EU` BigQuery dataset, yet allow `us-central1` GCS -> `US` BigQuery?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Graceful Degradation Under Partial Outage',
        scenarioPrompt:
          'A non-critical enrichment stream (weather metadata for delivery ETAs) experiences an external vendor outage for 4 hours. Should the main `orders` Silver pipeline halt completely, or degrade gracefully?',
        options: [
          'Degrade gracefully: ingest `orders` with `weather_status = "UNAVAILABLE"` / cached last-known city weather so core delivery & billing dashboards hit SLA, while queueing failed enrichment keys for async backfill once the weather API returns!',
          'Crash all billing and checkout pipelines for 4 hours.',
          'Invent fake `25°C sunny` weather values silently with no flag.',
          'Drop all orders placed during those 4 hours.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Decoupling non-critical enrichment from critical-path pipelines prevents third-party blips from cascading into core business outages—marking explicit `"UNAVAILABLE"` provenance enables safe downstream backfill later.',
          whyOptionsFail: [
            'Verified: graceful degradation with explicit `"UNAVAILABLE"` marker + async backfill keeps core SLAs green.',
            'Catastrophic overreaction for non-critical metadata.',
            'Fake values corrupt ML weather-feature training silently!',
            'Losing real orders is unacceptable.',
          ],
          interviewerFollowUp:
            'When *must* a pipeline **fail closed** (halt immediately) rather than degrading gracefully?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Idempotent Blue-Green Table Pipeline Testing in Prod',
        scenarioPrompt:
          'You built a complex `v2` pipeline replacing `v1` in production, and want real-world shadow validation without risking any production table writes. How do you deploy `v2` safely alongside `v1`?',
        options: [
          'Read from the **exact same production Bronze source / Pub/Sub subscription (using a second isolated consumer subscription)**, write `v2` outputs strictly to a separate **`shadow_v2`** dataset, compare `prod_v1` vs `shadow_v2` via DVT for 7 days, and cut views over only once parity is 100%.',
          'Share the exact same Pub/Sub subscription between `v1` and `v2` (stealing 50% of messages from `v1`!).',
          'Overwrite `prod_v1` tables directly from `v2` during testing.',
          'Test only on 2 mocked rows locally.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Attaching a second independent Pub/Sub subscription (`sub-v2-shadow`) onto the existing Bronze topic lets `v2` process 100% of real live production traffic into an isolated `shadow_v2` dataset with zero interference to `v1`!',
          whyOptionsFail: [
            'Verified: separate Pub/Sub subscription + isolated `shadow_v2` dataset tests real prod load safely.',
            'Sharing one Pub/Sub pull subscription load-balances messages—making BOTH `v1` and `v2` lose 50% of events!',
            'Corrupts live prod immediately.',
            'Misses real scale and skew.',
          ],
          interviewerFollowUp:
            'Sharing one Pub/Sub pull subscription between two jobs is a super common production outage! Explain why adding a test Dataflow job onto an **existing** Pub/Sub subscription silently steals 50% of prod events.',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Data Backup Strategy Against Ransomware / Rogue Admin',
        scenarioPrompt:
          'Even with BigQuery 7-day Time Travel, if a compromised `Owner` credential or rogue admin runs `DROP DATASET prod CASCADE` (deleting tables AND their Time Travel history after recovery window—or deleting KMS keys!), how do you protect petabyte backups against deletion?',
        options: [
          'Use **GCS Bucket Lock (`Retention Policy` in Locked mode)** + **Object Versioning** + automated periodic snapshots replicated into an **isolated Backup Security Project** (`cross-org/separate billing & minimal IAM` where even prod Admins lack `delete` rights)!',
          'Rely solely on `Time Travel = 7 days` in the same project.',
          'Keep a copy inside a second dataset in the exact same project with the same Admin IAM.',
          'Take screenshots of BigQuery schemas.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'An attacker with Admin in the prod project can drop datasets, delete KMS keys, or shorten retention. Isolating immutable backups (GCS Locked Retention Policy / BigQuery Snapshots pushed into an isolated Vault project with separate break-glass IAM) survives full prod-project compromise.',
          whyOptionsFail: [
            'Verified: immutable GCS Bucket Lock + cross-project isolated Security Vault protects against rogue admin/ransomware.',
            'An attacker with dataset Admin can drop tables/datasets directly (Time Travel only survives 7d max—or 0 if KMS key is scheduled/destroyed or organization wipes project).',
            'Same Admin IAM compromises both copies simultaneously.',
            'Doesn’t save data.',
          ],
          interviewerFollowUp:
            'Why must **CMEK KMS keys** ALSO never be instantly deleted (`destroy_scheduled_duration >= 30 days`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Choosing Micro-Batch vs Continuous Streaming SLA',
        scenarioPrompt:
          'Stakeholders ask for "Real-Time Streaming" for a customer churn dashboard—yet when probed, marketing only reviews the dashboard **once every morning at 9 AM**! How do you advise them on architecture & cost?',
        options: [
          'Push back diplomatically: building 24/7 stateful streaming costs 3–5x more engineering & compute overhead for zero business gain when a **scheduled hourly/daily BigQuery SQL/Dataform batch (free GCS Load Jobs)** easily exceeds their 9 AM SLA!',
          'Build a 50-node Flink + Kafka + Redis cluster anyway because streaming sounds cooler.',
          'Tell marketing to stop using dashboards.',
          'Stream manually via Python loops on a laptop.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Consulting seniority means aligning infrastructure complexity strictly to actual business SLAs. If data is only consumed once daily at 9 AM (or every 30 min), simple serverless batch ELT saves 70–80% cost and avoids 24/7 streaming on-call toil.',
          whyOptionsFail: [
            'Verified: align architecture to true consumption SLA—batch ELT beats unnecessary 24/7 streaming when dashboards are daily.',
            'Over-engineering wastes budget and engineering bandwidth.',
            'Unhelpful.',
            'Unreliable.',
          ],
          interviewerFollowUp:
            'When *is* 24/7 sub-minute streaming genuinely worth the extra cost & complexity?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Estimating Storage Growth & Compaction Overhead',
        scenarioPrompt:
          'You ingest 2 TB/day of raw append-only Parquet (`730 TB/year`). A junior engineer budgets solely for `730 TB` of GCS Standard (`~$14.6k/mo`)—ignoring **7-day Time Travel snapshots, cross-region DR replica, and non-current Object Versioning copies**! What realistic multiplier protects the cloud budget?',
        options: [
          'Account for **2x–3x total footprint** when combining active storage + cross-region DR replica + Time Travel/Fail-Safe/Object Versioning—and immediately mitigate via lifecycle rules (`expire non-current versions after 7d`), Physical Billing audit, and Autoclass/Coldline tiering!',
          'Multiply by `0.1x` because cloud storage always shrinks bills automatically.',
          'Ignore DR and staging costs in budgets.',
          'Assume Parquet duplicates 100x.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Forgotten non-current object versions (from daily overwrites!), Time Travel + Fail-Safe on high-churn tables, and DR cross-region copies routinely double or triple naive `TB/day * 365` estimates unless budgeted and capped with lifecycle expiration.',
          whyOptionsFail: [
            'Verified: budget for DR + versioning/time-travel overhead and cap with lifecycle expiration rules.',
            'Under-budgets catastrophically.',
            'Causes massive CFO budget surprises.',
            'Parquet compresses, doesn’t expand 100x.',
          ],
          interviewerFollowUp:
            'Why can turning on **GCS Object Versioning** *without* setting `numNewerVersions` / `age` lifecycle expiration quietly triple your GCS bill over a year on overwritten tables?',
        },
      },
    ],
  }),
];
