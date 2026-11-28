import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const SNOWFLAKE_3_DATABRICKS_1_SETS: McqSet[] = [
  buildMcqSet({
    id: 'mcq-snowflake-03',
    setNumber: 29,
    trackId: 'snowflake',
    trackSetIndex: 3,
    title: 'Zero-Copy Cloning, Time Travel / Fail-Safe Costs, Snowpark & Cortex AI',
    focusSummary: 'Copy-on-write Zero-Copy Cloning storage deltas, Transient vs Permanent Time Travel + 7-day Fail-Safe billing traps, Snowpark DataFrames vs Python UDF vectorization, and Snowflake Cortex SQL/RAG.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains Snowflake’s storage lifecycle mechanics, Python/Snowpark pushdown engine, and built-in Cortex AI SQL functions.',
        explanation:
          'Because Snowflake micro-partitions are immutable files in S3/GCS, **Zero-Copy Cloning** instantly duplicates 100 TB production databases into Dev/CI environments by copying only metadata pointers (`0 bytes` added initially!). Similarly, **Time Travel** and **Fail-Safe** retain dropped/updated micro-partitions—great for recovery, dangerous for cost on high-churn staging tables. Finally, **Snowpark** compiles Python DataFrame chains into native SQL/C++ pushdown, while **Cortex AI** runs LLM inference (`COMPLETE`, `EMBED_TEXT_768`, Cortex Search) inside your Snowflake governance boundary.',
        keyTerms: [
          {
            term: 'Zero-Copy Cloning (Copy-on-Write)',
            definition: 'Creating a writable clone of a DB/Schema/Table (`CREATE TABLE dev_orders CLONE prod_orders`) that shares existing immutable micro-partitions with `prod` at zero storage cost—billing only new/modified micro-partitions written independently to either copy.',
          },
          {
            term: 'Time Travel vs Fail-Safe (Permanent vs Transient)',
            definition: '**Time Travel** (0–90 days Enterprise, 0–1 day Standard) lets you query `AT(OFFSET => ...)` or `UNDROP TABLE`; **Fail-Safe** adds a mandatory **7-day non-queryable** disaster window on **Permanent** tables (0 days on **Transient** tables!).',
          },
          {
            term: 'Snowpark DataFrame vs Vectorized Python UDF',
            definition: '**Snowpark DataFrames** transpile lazily to native Snowflake SQL (zero Python VM overhead!); **Vectorized Python UDFs (`@udf` with Pandas Series batching)** run inside Snowpark sandboxed Python runtimes in vectorized batches instead of row-by-row.',
          },
          {
            term: 'Snowflake Cortex AI & Cortex Search',
            definition: 'Managed LLM SQL functions (`SNOWFLAKE.CORTEX.COMPLETE`, `EMBED_TEXT_1024`) and hybrid vector+keyword **Cortex Search Service** keeping PII/enterprise data completely inside Snowflake without external API keys.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Exposes why overwriting a 2 TB staging table daily as a Permanent table bills you for 16 TB of hidden Fail-Safe & Time Travel storage!',
        title: 'Why a 2 TB Daily `CREATE OR REPLACE TABLE` Staging Table Cost 16 TB in Billing',
        input: 'ETL drops and rebuilds a 2 TB **Permanent** staging table `stg_events` once daily with default `DATA_RETENTION_TIME_IN_DAYS = 1`.',
        transformation:
          'Active table = 2 TB. Time Travel (1 day) retains yesterday’s replaced 2 TB = +2 TB. Permanent table **7-day Fail-Safe** retains all 7 daily replaced snapshots = **+14 TB** (`2 + 2 + 14 = 18 TB` total!). Switching `stg_events` to **`CREATE TRANSIENT TABLE` (`DATA_RETENTION_TIME_IN_DAYS = 0`)** cuts Time Travel to 0 days AND Fail-Safe to **0 days**!',
        output: 'Storage bill on `stg_events` drops immediately from ~18 TB down to **2 TB** (89% storage savings!).',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives high-leverage Snowflake storage, Snowpark, and Cortex operational guardrails.',
        steps: [
          {
            stepTitle: 'Step 1: Mark High-Churn Staging/Intermediate Tables as `TRANSIENT`',
            detail: 'Transient tables skip the mandatory 7-day non-queryable Fail-Safe tier—saving 7x storage churn on daily truncated/replaced intermediate tables.',
          },
          {
            stepTitle: 'Step 2: Use Zero-Copy `CLONE` + `AT(TIMESTAMP)` for Pre-Migration Backups & PR CI',
            detail: 'Instead of copying 50 TB to test a risky dbt refactor, clone `CREATE SCHEMA pr_123 CLONE prod_db.analytics` in 2 seconds at 0 storage cost (remembering to `DROP SCHEMA pr_123` after CI finishes!).',
          },
          {
            stepTitle: 'Step 3: Keep Snowpark Lazy Until `.collect()`—And Batch Python UDFs With `@vectorized`',
            detail: 'Calling `.to_pandas()` mid-pipeline pulls gigabytes across the network into the client; keep transforms inside `snowflake.snowpark.DataFrame` and use Pandas Batch (`@pandas_udf`) when Python libraries (`scikit-learn`, `scipy`) are needed.',
          },
          {
            stepTitle: 'Step 4: Remember Cloned Databases DO NOT Clone Pipes or External Stages Silently',
            detail: 'Know what Zero-Copy Cloning preserves vs drops: cloning a table copies data pointers and privileges (`COPY GRANTS` if requested), whereas cloning a database skips Snowpipes referencing internal stages and resets object history pointers.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Prepares you to solve Snowflake billing mysteries, cloning security questions, and Snowpark vs Spark vs Cortex trade-offs.',
        clarifyingChecks: [
          'Is the high-churn table recoverable from upstream S3/Bronze (`TRANSIENT`, 0-day retention) or critical system-of-record (`PERMANENT` + Fail-Safe)?',
          'In Snowpark, can the logic be expressed via `snowpark.functions` (pure SQL pushdown) or does it truly need a Python UDF/UDTF?',
          'For Cortex AI cost/latency: are we running `COMPLETE(\'llama3-70b\', ...)` over 10M rows blindly, or pre-filtering/caching embeddings first?',
        ],
        baselineToOptimal:
          'Baseline uses `PERMANENT` tables for ephemeral `TRUNCATE+INSERT` staging, `SELECT *` into local Pandas before processing, and external REST LLM calls leaking governance. Optimal uses `TRANSIENT` staging, Zero-Copy Clones for CI/rollback, Snowpark SQL pushdown / vectorized UDFs, and Cortex hybrid search.',
        commonTraps: [
          'Running `CREATE OR REPLACE TABLE` daily on a `PERMANENT` staging table without noticing `STORAGE_USAGE` charges 7 days of Fail-Safe for every replaced version!',
          'Calling `df.to_pandas()` inside a Snowpark Stored Procedure when `df` has 500M rows -> instant Virtual Warehouse Python sandbox OOM!',
          'Deleting a prod row, realizing 20 minutes later, and expecting **`FAIL-SAFE`** to work via self-service `SELECT ... AT(...)`—Fail-Safe is **NOT queryable by users** (requires a slow Snowflake Support ticket only for disaster recovery; Time Travel is self-service!).',
        ],
      },
    },
    items: [
      {
        difficulty: 'Hard',
        conceptTag: 'Permanent Table Daily Overwrite + 7-Day Fail-Safe Storage Explosion',
        scenarioPrompt:
          'Your Snowflake `ACCOUNT_USAGE.TABLE_STORAGE_METRICS` shows a nightly `TRUNCATE + INSERT` staging table holding only `1 TB` of active rows (`ACTIVE_BYTES = 1 TB`), yet billing **8 TB (`FAILSAFE_BYTES = 7 TB`)**! Why, and what DDL change eliminates that 7 TB bill?',
        options: [
          'Snowflake encrypts active bytes at an 8x expansion factor.',
          'Because `TRUNCATE + INSERT` creates brand-new micro-partitions daily on a **Permanent** table, Snowflake moves all old replaced partitions into **mandatory 7-day Fail-Safe** (`7 x 1 TB = 7 TB`)! Switching it to a **`TRANSIENT`** table (`DATA_RETENTION_TIME_IN_DAYS = 0`) drops Fail-Safe storage to **0 bytes**.',
          'Increase `DATA_RETENTION_TIME_IN_DAYS` to `90` so Fail-Safe shrinks.',
          'Run `ALTER TABLE RECLUSTER` daily.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Every `PERMANENT` table automatically retains dropped/replaced micro-partitions for 7 days in Fail-Safe (non-configurable!). High-churn staging/temp-replacement tables should ALWAYS be `CREATE TRANSIENT TABLE` (0 days Fail-Safe) or `TEMPORARY` (session-scoped).',
          whyOptionsFail: [
            'Compression shrinks data, never expands 8x.',
            'Verified: `TRANSIENT` tables eliminate the mandatory 7-day Fail-Safe multiplier on high-churn tables.',
            'Raising Time Travel just adds *more* `TIME_TRAVEL_BYTES` before Fail-Safe even starts!',
            'Reclustering creates *even more* replaced micro-partitions entering Fail-Safe!',
          ],
          interviewerFollowUp:
            'Wait: if someone runs **`CREATE OR REPLACE TABLE stg AS SELECT ...`** every night on a *Permanent* table instead of `TRUNCATE + INSERT`, does Fail-Safe STILL retain all 7 old table versions?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Zero-Copy Cloning Shared vs Divergent Storage Billing',
        scenarioPrompt:
          'You run `CREATE DATABASE dev_db CLONE prod_db` on a `50 TB` production database so 10 engineers can run schema tests. One week later, you `DELETE` 40% of rows inside `dev_db.sales`, while `prod_db.sales` stays untouched. How much total storage do `prod_db` + `dev_db` consume right after that `DELETE`?',
        options: [
          '`50 TB` total—deleting rows frees pointers immediately.',
          '`100 TB` because cloning copies all files physically at clone time.',
          'Close to **`50 TB + Time Travel retention of modified micro-partitions`** (plus metadata)—existing untouched micro-partitions stay shared once (`0 extra`), and `DELETE` only writes tiny delta/new micro-partitions for affected files in `dev_db` (while `prod_db` still holds Time Travel pointers to originals!).',
          '`30 TB` because `dev_db` deletes rows inside `prod_db` too.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Copy-on-write cloning shares immutable micro-partitions without duplicating bytes. Modifying rows in `dev_db` writes *only* new micro-partitions for the changed files in `dev_db`, while `prod_db` keeps pointing to original partitions—NEVER mutating `prod_db`.',
          whyOptionsFail: [
            'Deleting rows doesn’t drop shared partitions still owned by `prod_db` (and creates Time Travel/new rewritten files for partially deleted partitions!).',
            'Zero-Copy Clone copies metadata pointers only, not 50 TB.',
            'Verified: untouched partitions stay single-copy shared; only new/rewritten partitions add storage.',
            'Clones are strictly isolated; writes in `dev_db` never touch `prod_db`.',
          ],
          interviewerFollowUp:
            'If `prod_db` updates 100% of rows next week, why does `dev_db` **keep holding on to** the old 50 TB micro-partitions (preventing them from expiring out of `prod_db` billing) until `dev_db` is also dropped?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Time Travel Self-Service vs Fail-Safe Disaster Recovery',
        scenarioPrompt:
          'At 10:00 AM, a script accidentally runs `UPDATE users SET email = NULL` without a `WHERE` clause on a Standard Edition table configured with `DATA_RETENTION_TIME_IN_DAYS = 1`. Nobody notices until **4 days later**. Can your team self-recover via `SELECT * FROM users AT(OFFSET => -345600)`?',
        options: [
          'Yes—Standard Edition includes 90 days of Time Travel.',
          'Yes—query `FROM users FAILSAFE(...)`.',
          'No! With `DATA_RETENTION_TIME_IN_DAYS = 1`, **Time Travel expired after 24 hours**; at day 4, the old micro-partitions sit in **Fail-Safe**, which is **NOT self-service queryable**—only Snowflake Support can attempt a slow manual Fail-Safe restore ticket!',
          'No—Standard Edition has zero Fail-Safe.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Standard Edition caps Time Travel at `1 day` (Enterprise supports up to `90 days`). Once past `DATA_RETENTION_TIME_IN_DAYS`, SQL `AT(...)` / `BEFORE(...)` / `UNDROP` fails immediately; Fail-Safe (days 2–8 on Permanent tables) is strictly a last-resort Snowflake Support recovery path with no SLA.',
          whyOptionsFail: [
            '90-day Time Travel requires **Enterprise Edition** (or higher).',
            'There is no SQL `FAILSAFE(...)` query syntax.',
            'Verified: Time Travel is self-service (max 1d Standard / 90d Enterprise); Fail-Safe is support-ticket-only disaster recovery.',
            'Permanent tables on Standard Edition DO include 7-day Fail-Safe.',
          ],
          interviewerFollowUp:
            'When someone runs `CREATE OR REPLACE TABLE users AS SELECT ...`, why does `UNDROP TABLE users` fail with *"already exists"* unless you rename the broken replacement table first?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Snowpark `.to_pandas()` Client-Side OOM vs Server-Side Pushdown',
        scenarioPrompt:
          'A data scientist rewrites a Spark job into **Snowpark Python** on an `L` Virtual Warehouse, yet their script crashes with `MemoryError` on a 16 GB orchestration container! Looking at their code, what defeated Snowflake’s server-side pushdown?',
        codeSnippet: `df = session.table("prod.events_500m")\npdf = df.filter(col("country") == "US").to_pandas()\npdf["score"] = pdf["x"] * 2 + pdf["y"]\nsession.write_pandas(pdf, "prod.scored")`,
        codeLanguage: 'python',
        options: [
          'Snowpark `session.table` always runs locally on laptops.',
          'Calling **`.to_pandas()` materialized 500M rows over HTTPS into the Python client container’s 16 GB RAM**, then `write_pandas` uploaded them all back! Keeping `.with_column("score", col("x") * 2 + col("y")).write.save_as_table(...)` executes **100% inside Snowflake SQL** with zero network egress!',
          'Snowpark does not support multiplying columns.',
          'Using `filter()` before `to_pandas()` doubles memory.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Snowpark DataFrames are lazy SQL expression trees until an action like `.collect()` or `.to_pandas()` pulls data across the wire into Python RAM! Using `snowpark.functions` + `.write.save_as_table()` pushes 100% of compute into the Virtual Warehouse (`INSERT INTO ... SELECT`).',
          whyOptionsFail: [
            'Snowpark DataFrame operations compile to SQL inside Snowflake until materialized locally.',
            'Verified: never call `.to_pandas()` on huge DataFrames just to compute column transforms and `write_pandas()` back!',
            'Arithmetic expressions compile straight to SQL.',
            'Filtering actually reduced rows, just not enough to fit in 16 GB RAM.',
          ],
          interviewerFollowUp:
            'When a model genuinely needs Python libraries (`xgboost` scoring) that don’t exist in SQL, how does a **Snowpark Vectorized Python UDF (`@pandas_udf`)** avoid calling `.to_pandas()` on the client?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Vectorized Python UDFs vs Row-by-Row Scalar UDF Overhead',
        scenarioPrompt:
          'Your Snowpark scalar Python UDF (`def normalize_text(s: str) -> str`) runs across 50 million rows and takes 18 minutes on a `LARGE` warehouse—mostly spent in Python/JVM serialization round-trips! How do you speed it up 5–20x inside Snowflake without rewriting in C?',
        options: [
          'Use **`@udf` with Pandas batch input (`PandasSeries[str] -> PandasSeries[str]`, Vectorized Python UDF)** with `max_batch_size`—amortizing serialization overhead and leveraging vectorized Pandas/NumPy C-loops across batches of thousands of rows!',
          'Switch to a `4X-LARGE` warehouse and keep row-by-row serialization.',
          'Wrap the UDF inside `QUALIFY`.',
          'Set `AUTO_SUSPEND = 0`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Row-by-row Python invocation incurs per-row Arrow/marshaling overhead 50 million times. Snowpark **Vectorized Python UDFs** pass Arrow-backed `pandas.Series` / `pandas.DataFrame` chunks directly, slashing Python interpreter dispatch overhead massively.',
          whyOptionsFail: [
            'Verified: Vectorized (`PandasSeries`/`PandasDataFrame`) Python UDFs eliminate per-row marshaling overhead.',
            'Throwing a `4XL` warehouse wastes 16x credits on inefficient row-by-row overhead.',
            '`QUALIFY` doesn’t change Python UDF batching.',
            'Unrelated.',
          ],
          interviewerFollowUp:
            'Why do **external network access integrations (`EXTERNAL_ACCESS_INTEGRATION`)** inside Snowflake UDFs need strict batching (`UDTF` or pre-deduplicating keys) before calling an external geocoding API on 10M rows?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Snowflake Cortex AI Cost & Governance Advantage',
        scenarioPrompt:
          'A healthcare analytics client wants LLM sentiment classification and entity extraction over 2M clinical call transcripts stored in Snowflake, but Security forbids sending PHI outside Snowflake’s SOC2/HIPAA VPC boundary to public OpenAI endpoints. How does **Snowflake Cortex AI** solve this cleanly?',
        options: [
          'Export encrypted CSVs to laptops and run local scripts.',
          'Call **`SNOWFLAKE.CORTEX.COMPLETE(...)` / `SENTIMENT(...)`** directly in SQL inside Snowflake’s fully managed VPC compute boundary—zero PHI egress, governed by Snowflake RBAC/Masking, and billed transparently via Snowflake credits!',
          'Use `COPY INTO` to send data to public ChatGPT.',
          'Store prompts inside `VARIANT` and wait for `AUTO_CLUSTERING`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Snowflake Cortex runs serverless foundation models inside Snowflake’s security perimeter—keeping HIPAA/PII governance, RBAC, and network boundaries intact while letting analysts invoke LLM inference natively inside SQL or Snowpark.',
          whyOptionsFail: [
            'Exporting PHI to laptops violates HIPAA security immediately.',
            'Verified: Snowflake Cortex keeps enterprise/regulated data strictly inside Snowflake’s security boundary.',
            'Sends PHI externally.',
            'Nonsense.',
          ],
          interviewerFollowUp:
            'If 2M transcripts include 500,000 exact duplicate boilerplate IVR messages, how do you cut `CORTEX.COMPLETE` token costs before calling the model?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Cortex Search Service Hybrid Retrieval (Vector + Keyword) vs Raw `VECTOR_COSINE_SIMILARITY`',
        scenarioPrompt:
          'A team runs RAG retrieval inside Snowflake by storing 5M `VECTOR(FLOAT, 1024)` embeddings in a table and scanning `ORDER BY VECTOR_COSINE_SIMILARITY(emb, :query_emb) DESC LIMIT 5` per chat turn—causing 12-second latency AND missing exact invoice IDs like `"INV-99412"`! Which native Snowflake feature fixes both latency and exact keyword recall?',
        options: [
          'Add `CLUSTER BY (emb)` on the `VECTOR` column.',
          '**Snowflake Cortex Search Service**—automatically manages chunk embeddings, HNSW-style approximate vector indexing, AND **BM25 keyword + semantic hybrid search** with sub-second freshness (`TARGET_LAG`)!',
          'Convert `VECTOR` to `VARCHAR`.',
          'Run `SELECT *` on a `4XL` warehouse.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Brute-force `VECTOR_COSINE_SIMILARITY` scans every single embedding row linearly (slow + burns Virtual Warehouse compute!) AND pure dense vectors struggle on exact rare SKU/invoice tokens (`INV-99412`). **Cortex Search** handles managed hybrid semantic+keyword retrieval and indexing at low latency.',
          whyOptionsFail: [
            '1024-dimensional dense vectors cannot be clustered effectively with 1D min/max zone maps!',
            'Verified: Cortex Search adds managed hybrid (vector + keyword) indexing without brute-force table scans.',
            'Breaks numeric vector math.',
            'Brute-force scanning on `4XL` is absurdly expensive for interactive chat QPS.',
          ],
          interviewerFollowUp:
            'How does **Row Access Policy** enforcement work when an analyst or RAG app queries through Cortex Search or a base table in Snowflake?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Snowpark Container Services (SPCS) vs Python Warehouse UDF Sandbox',
        scenarioPrompt:
          'You need to run a custom **PyTorch GPU vision model + Rust binary** over overhead imagery inside Snowflake, but standard Python UDF warehouses lack GPUs, arbitrary OS shared libraries (`.so`), and long-running web sockets. Which Snowflake runtime supports containerized arbitrary GPU workloads natively?',
        options: [
          'Snowflake Standard SQL Views.',
          'Snowflake Stored Procedures in JavaScript.',
          '**Snowpark Container Services (SPCS)**—runs OCI/Docker containers (including NVIDIA **GPU compute pools**, custom system binaries, and REST services) right next to your Snowflake tables without moving data out!',
          'Snowpipe Streaming.',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'Standard Python UDFs run in restricted CPU-only Conda sandboxes (`15-min` timeout, no arbitrary C/GPU drivers). **Snowpark Container Services (SPCS)** runs full Docker containers on managed CPU/GPU compute pools inside Snowflake’s security perimeter.',
          whyOptionsFail: [
            'Views are SQL-only.',
            'JS Stored Procedures are CPU/control-flow only.',
            'Verified: SPCS unlocks GPUs, arbitrary Docker images, and native services inside Snowflake.',
            'Snowpipe Streaming is for row ingestion.',
          ],
          interviewerFollowUp:
            'How can SQL analysts still invoke a PyTorch model hosted inside an SPCS container directly from a `SELECT` statement?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dynamic Data Masking (`MASKING POLICY`) + Tag-Based Governance',
        scenarioPrompt:
          'You have 80 tables containing `ssn`, `email`, and `phone` columns across 12 schemas, and analysts in `ROLE_ANALYST` must see masked values (`***-**-1234`) while `ROLE_COMPLIANCE` sees cleartext. Instead of manually running `ALTER TABLE ... MODIFY COLUMN ... SET MASKING POLICY` on 400 columns individually, what Snowflake governance pattern scales cleanly?',
        options: [
          'Duplicate all 80 tables into separate `masked_` and `raw_` schemas.',
          '**Tag-Based Masking Policies**: attach the `MASKING POLICY` once to an **Object Tag** (e.g., `pii_level = \'HIGH\'`), then tag columns (or auto-classify via `SYSTEM$CLASSIFY`!) so any new tagged column inherits the masking rule automatically!',
          'Use `WHERE CURRENT_ROLE()` inside 80 separate Views.',
          'Store encrypted strings and hand out AES keys in Slack.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Tag-based masking policies eliminate drift across hundreds of columns and tables: masking rules follow the semantic `TAG` dynamically rather than requiring bespoke views or brittle per-column scripts.',
          whyOptionsFail: [
            'Duplicating 80 tables doubles storage and creates sync drift.',
            'Verified: Object Tag + Masking Policy gives centralized zero-copy column governance.',
            'Maintaining 80 wrapper views breaks whenever schemas evolve.',
            'Insecure and unscalable.',
          ],
          interviewerFollowUp:
            'Wait: if `ROLE_ANALYST` sees masked `email` (`***@domain.com`), what breaks silently if they run `SELECT COUNT(DISTINCT email)` or `JOIN` on `email`—and why does **Deterministic Tokenization / Hash-Masked `SHA2`** sometimes help?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Cloning Production DB With `COPY GRANTS` & Access Governance',
        scenarioPrompt:
          'You promote a blue/green rebuilt database using `ALTER DATABASE prod SWAP WITH prod_staging` (or `CREATE TABLE ... CLONE ...`). Downstream BI dashboards immediately fail with **`SQL access control error: Insufficient privileges`**! Why?',
        options: [
          'Cloned tables lose all data rows on `SWAP`.',
          '`CREATE ... CLONE` (and `CREATE OR REPLACE`) **does NOT preserve explicit object-level `GRANT`s** unless **`COPY GRANTS`** is explicitly included—and `SWAP WITH` swaps the objects *along with their existing grants*!',
          'Virtual Warehouses forget their `WAREHOUSE_SIZE`.',
          'Result Cache blocks `ROLE_BI`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A classic blue/green deployment outage in Snowflake! `CREATE OR REPLACE TABLE prod_t ...` wipes all `GRANT SELECT ON prod_t TO ROLE bi_reader` unless `COPY GRANTS` is specified, AND `SWAP WITH` exchanges grants between the two tables so `prod_staging` MUST carry identical grants before swapping!',
          whyOptionsFail: [
            'Data stays completely intact during clone/swap.',
            'Verified: explicit `COPY GRANTS` (or matching pre-swap privileges / Future Grants) prevents BI permission outages.',
            'Warehouse sizing isn’t tied to table swaps.',
            'Result cache isn’t the cause of access-control errors.',
          ],
          interviewerFollowUp:
            'How do **`MANAGED ACCESS` schemas** and **`GRANT SELECT ON FUTURE TABLES IN SCHEMA`** reduce the risk of missing grants during blue/green table replacements?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Zero-Copy Cloning for Instant `UNDROP` / Pre-Release Safety Net',
        scenarioPrompt:
          'Before running a complex manual backfill `DELETE + MERGE` on a critical 20 TB `ledger` table, what takes `< 2 seconds` and `$0` initial storage as an instant rollback safety net?',
        options: [
          'Exporting 20 TB to S3 as Parquet.',
          '`CREATE TABLE ledger_backup_2026 CLONE ledger;` (zero-copy instant metadata snapshot before running the backfill; drop it afterward once verified!).',
          'Disabling Time Travel.',
          'Running `SELECT *` into Snowsight.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Zero-Copy Cloning creates an instant, point-in-time writable/swappable snapshot in ~1–2 seconds with zero file copying—so if the backfill goes wrong, `ALTER TABLE ledger SWAP WITH ledger_backup_2026` restores instantly!',
          whyOptionsFail: [
            'Exporting 20 TB to S3 takes hours and massive compute credits.',
            'Verified: Zero-Copy Clone + `SWAP WITH` is the gold-standard instant pre-migration safety net.',
            'Removing Time Travel destroys rollback capability.',
            'Cannot download 20 TB into browser.',
          ],
          interviewerFollowUp:
            'Why should you schedule an automated expiration or cleanup check so those `*_backup_2026` clones don’t sit forgotten for 6 months pinning old micro-partitions?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Snowflake Apache Iceberg Tables (Externally Managed vs Snowflake-Managed)',
        scenarioPrompt:
          'A Google Cloud / multi-engine client keeps petabytes of Parquet in GCS so both **Dataproc Spark** and **Snowflake** read the same zero-copy open data without ingesting twice into proprietary Snowflake storage. Which Snowflake table type reads/writes open **Parquet + Iceberg metadata** natively in GCS/S3?',
        options: [
          'Standard Snowflake Permanent Table.',
          '**Snowflake Iceberg Tables** (either Snowflake-managed catalog or externally managed catalog like Polaris/BigLake/Glue), combining Snowflake SQL performance with open Apache Iceberg Parquet files on customer GCS/S3 buckets!',
          'Snowflake Temporary Table.',
          'Classic CSV External Stage with zero metadata.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Snowflake Iceberg Tables store data as standard open Parquet files + Iceberg snapshots inside the customer’s own GCS/S3 bucket (`EXTERNAL_VOLUME`), letting Spark/Trino/BigQuery BigLake and Snowflake share a single open lakehouse copy without cross-cloud egress or double storage!',
          whyOptionsFail: [
            'Standard Permanent tables store data inside Snowflake-managed internal cloud buckets inaccessible directly to external Spark jobs.',
            'Verified: Snowflake Iceberg Tables bridge open lakehouse Parquet/Iceberg storage with Snowflake compute.',
            'Temporary tables are session-only.',
            'Unindexed raw CSV external tables perform terribly compared to Iceberg metadata pruning.',
          ],
          interviewerFollowUp:
            'In Snowflake **Externally Managed Iceberg Tables** (where Spark writes new snapshots), what catalog sync step lets Snowflake discover new snapshots promptly without scanning GCS buckets?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Snowpark Stored Procedures (`EXECUTE AS CALLER` vs `EXECUTE AS OWNER`)',
        scenarioPrompt:
          'A shared Snowpark Stored Procedure needs to clone a caller’s personal dev schema and read caller-scoped row access policies (`CURRENT_USER()` / `CURRENT_ROLE()`). When deployed with the default `EXECUTE AS OWNER`, why do those checks break?',
        options: [
          'Default **`EXECUTE AS OWNER`** executes SQL under the procedure *creator’s* role and hides caller context (`CURRENT_ROLE()`), whereas **`EXECUTE AS CALLER`** runs with the *invoker’s* exact roles, warehouse permissions, and session state!',
          '`EXECUTE AS OWNER` runs faster on GPUs.',
          'Stored procedures cannot call `CREATE TABLE`.',
          '`EXECUTE AS CALLER` turns off SQL syntax checking.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'In Snowflake, stored procedures default to `EXECUTE AS OWNER` (useful when wrapping restricted admin actions like creating users safely), whereas user-scoped analytics/session procedures need `EXECUTE AS CALLER` so RBAC, session variables, and `CURRENT_ROLE()` reflect who called it.',
          whyOptionsFail: [
            'Verified: understand `OWNER` (elevated/encapsulated admin helper) vs `CALLER` (inherits invoker RBAC & session context).',
            'Execution privilege mode has nothing to do with GPUs.',
            'Stored procedures run full DDL/DML easily.',
            'False.',
          ],
          interviewerFollowUp:
            'Why are **`EXECUTE AS CALLER`** procedures slightly riskier if someone injects untrusted string-concatenated SQL compared to parameterized bindings?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Time Travel `AT(STATEMENT => ...)` vs `BEFORE(STATEMENT => ...)`',
        scenarioPrompt:
          'You know the exact `QUERY_ID` (`01b4a...`) of an accidental `DELETE FROM invoices WHERE status = \'OPEN\'`. You want to recover the exact state **immediately prior** to that bad `DELETE` without accidentally including its damage. Which clause must you use?',
        options: [
          '`AT(STATEMENT => \'01b4a...\')`',
          '**`BEFORE(STATEMENT => \'01b4a...\')`**—because `AT(STATEMENT => id)` includes the changes MADE by that statement, whereas `BEFORE(STATEMENT => id)` snapshots the table strictly BEFORE that statement committed!',
          '`AT(OFFSET => 0)`',
          '`CHANGES(INFORMATION => \'DEFAULT\')`',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Super common Time Travel bug under incident pressure! `AT(STATEMENT => qid)` points *at/including* the effects of `qid`; **`BEFORE(STATEMENT => qid)`** gives the clean pre-mistake snapshot immediately preceding `qid`.',
          whyOptionsFail: [
            '`AT(STATEMENT)` shows the table *after* the bad `DELETE` ran!',
            'Verified: always use `BEFORE(STATEMENT => bad_qid)` to roll back an erroneous DML statement.',
            '`OFFSET => 0` means right now.',
            '`CHANGES` returns a diff stream over an interval, not the pre-DML table image alone.',
          ],
          interviewerFollowUp:
            'Once you verify `SELECT COUNT(*) FROM invoices BEFORE(STATEMENT => \'01b4a...\')` looks clean, what is the safest 2-step atomic way to restore `invoices` in production?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cortex `TRY_COMPLETE` vs `COMPLETE` Resilience in Batch Pipelines',
        scenarioPrompt:
          'You run `SNOWFLAKE.CORTEX.COMPLETE(\'mistral-large2\', prompt)` inside a nightly batch SQL pipeline over 100,000 customer reviews. One single review hits a content-safety / context-length edge error, and the **entire 100,000-row batch query aborts and rolls back**! How do you prevent 1 bad row from failing the whole batch?',
        options: [
          'Use **`SNOWFLAKE.CORTEX.TRY_COMPLETE(...)`** (returns `NULL` / structured error gracefully for failing rows instead of aborting the whole transaction) + inspect `TRY_COMPLETE` failures in a quarantine check!',
          'Wrap SQL in Python `eval()`.',
          'Set `ON_ERROR = CONTINUE` on `SELECT`.',
          'Truncate all strings to 10 characters.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Just like `TRY_CAST` / `TRY_PARSE_JSON`, **`TRY_COMPLETE`** isolates per-row LLM safety/token errors cleanly (`NULL` or error object depending on response format), letting 99,999 valid rows commit while routing failures to retry/DLQ.',
          whyOptionsFail: [
            'Verified: `TRY_COMPLETE` prevents single-row LLM exceptions from aborting massive SQL batches.',
            'Not Snowflake SQL.',
            '`ON_ERROR` is a `COPY INTO` option, not valid on `SELECT`.',
            'Destroys review context.',
          ],
          interviewerFollowUp:
            'How do you use Cortex **`RESPONSE_FORMAT` (JSON Schema structured outputs)** so downstream dbt models never crash parsing conversational markdown out of `COMPLETE()`?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Directory Tables & Unstructured File Catalog (`@stage`) in Snowflake',
        scenarioPrompt:
          'You store 500,000 PDFs and satellite PNG/GeoTIFF metadata manifests in S3/GCS external storage and want SQL/Snowpark analysts to list, filter by `LAST_MODIFIED` / file size, and run Cortex PDF extraction without writing `boto3` scripts. Which Snowflake stage feature maintains a queryable SQL table of object metadata?',
        options: [
          'A **Directory Table (`DIRECTORY = (ENABLE = TRUE)`)** attached to the Stage (`SELECT * FROM DIRECTORY(@my_stage)`), synced via event notifications or `ALTER STAGE ... REFRESH`.',
          'A Snowflake `SEQUENCE`.',
          'A `CLUSTER BY` clause on `SYSTEM$STATUS`.',
          '`SHOW VARIABLES`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Directory Tables expose unstructured cloud object listings (`RELATIVE_PATH`, `SIZE`, `MD5`, `FILE_URL`) directly as a first-class SQL table—allowing incremental Streams on `@stage` directories (`CREATE STREAM pdf_stream ON STAGE my_stage`) to trigger Snowpark/Cortex processing!',
          whyOptionsFail: [
            'Verified: Stage Directory Tables + Streams turn unstructured object storage into SQL-queryable event-driven pipelines.',
            'Sequences generate numeric IDs.',
            'Invalid.',
            'Lists session SQL variables.',
          ],
          interviewerFollowUp:
            'What is the difference between **`BUILD_SCOPED_FILE_URL`** (time-limited secure role-verified access) vs **`GET_PRESIGNED_URL`** when passing unstructured files to external or Snowpark consumers?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Snowpark Lazy Execution & Repeated Action Re-Computation Trap',
        scenarioPrompt:
          'In Snowpark Python, an engineer builds `base_df = session.table("big_orders").join(...).agg(...)` and then executes `base_df.count()`, `base_df.show()`, and `base_df.write.save_as_table("out")`—causing Snowflake to execute the **exact expensive 10 TB join 3 separate times**! Why, and how do you fix it?',
        options: [
          'Snowpark DataFrames are **lazy query plans**, not cached memory tables—calling 3 actions compiles and runs 3 separate SQL queries! Calling **`base_df.cache_result()`** materializes a session-scoped temporary table once so subsequent actions reuse it.',
          'Snowpark crashes after 2 actions on one DataFrame.',
          '`count()` mutates `base_df` to empty.',
          'Result Cache always handles `.write.save_as_table()` for free.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Every Snowpark action (`.count()`, `.show()`, `.collect()`, `.save_as_table()`) triggers SQL execution of the full upstream DAG! Calling `cached = base_df.cache_result()` writes a temporary table once cleanly—avoiding 3x warehouse billing.',
          whyOptionsFail: [
            'Verified: `df.cache_result()` materializes an intermediate temporary table in Snowflake when a heavy DataFrame feeds multiple actions.',
            'No 2-action limit exists.',
            'DataFrames are immutable.',
            '`save_as_table` does DML write work and cannot skip upstream query evaluation via Result Cache alone if uncached/non-identical!',
          ],
          interviewerFollowUp:
            'Wait: when you only run ONE final `.write.save_as_table()` action, why would calling `.cache_result()` beforehand actually **hurt** performance?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Cortex Document AI / `PARSE_DOCUMENT` OCR Pipeline Design',
        scenarioPrompt:
          'An insurance client uploads 50,000 scanned multi-page PDF invoices per day to GCS and needs structured line-items (`invoice_id`, `total_amt`, `line_items[]`) inside Snowflake tables cleanly. What native Snowflake workflow extracts structured JSON without spinning up separate AWS Textract + Lambda glue?',
        options: [
          '`COPY INTO` with `FILE_FORMAT = (TYPE = CSV)` on raw `.pdf` binary bytes.',
          'Land PDFs in a Stage with **`DIRECTORY = (ENABLE = TRUE)`**, detect arrivals via a **Stage Stream**, and process batches via **`SNOWFLAKE.CORTEX.PARSE_DOCUMENT`** + **`COMPLETE` (structured JSON schema)** into normalized Silver tables!',
          'Cast `BINARY` to `UTF-8 VARCHAR`.',
          'Use `SNOWPIPE STREAMING` directly on `.pdf` files.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Combining **Stage Directory Table + Stream + Serverless Task + `CORTEX.PARSE_DOCUMENT`** handles incremental PDF ingestion, OCR/layout parsing, and structured extraction completely inside Snowflake SQL with full audit lineage.',
          whyOptionsFail: [
            'CSV parsers cannot decode PDF binary streams.',
            'Verified: Directory Table + Stream + `CORTEX.PARSE_DOCUMENT` builds end-to-end unstructured-to-structured pipelines inside Snowflake.',
            'PDF streams are compressed binary/vector objects, not readable UTF-8.',
            'Snowpipe Streaming ingests structured row records, not raw PDF blobs.',
          ],
          interviewerFollowUp:
            'Why should your post-extraction pipeline ALWAYS keep `source_file_md5`, `page_count`, and confidence checks (`total_amt == SUM(line_items.amt)`) before promoting invoices into Financial Gold?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Snowpark Testing Locally Without Burning Cloud Credits (`local_testing`)',
        scenarioPrompt:
          'Your CI/CD pipeline runs 200 PyTest unit tests for Snowpark Python transformations on every PR commit. Opening live Snowflake sessions for all 200 tiny unit tests takes 4 minutes and wakes up CI warehouses constantly! What Snowflake capability runs Snowpark DataFrame PyTests **100% locally in-memory** during PR checks?',
        options: [
          'Snowpark **Local Testing Framework (`Session.builder.config("local_testing", True).create()`)**—emulates Snowpark DataFrame, SQL functions, and mocked tables directly in local Python memory for millisecond CI unit tests!',
          'Docker-in-Docker Snowflake server container.',
          'Running SQL inside SQLite with zero API compatibility.',
          'Skipping unit tests entirely until production.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Snowpark’s built-in `local_testing = True` mode emulates DataFrame transforms in local Python with zero cloud calls—giving sub-second PR feedback on business logic before integration tests run against a cloned Snowflake CI schema.',
          whyOptionsFail: [
            'Verified: `local_testing = True` speeds up Snowpark unit CI, complemented by Zero-Copy Clone integration tests.',
            'Snowflake does not publish a self-hosted Snowflake engine Docker image.',
            'SQLite lacks Snowpark DataFrame APIs and Snowflake SQL functions.',
            'Never ship untested transform logic.',
          ],
          interviewerFollowUp:
            'What limitations of `local_testing = True` mean you STILL need an integration smoke test against a real cloned Snowflake environment before merging?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Replication Group vs Zero-Copy Clone Across Cloud Regions',
        scenarioPrompt:
          'A team tries `CREATE DATABASE dr_db CLONE prod_db` across **different regions** (`aws_us_east_1` -> `gcp_asia_south1`) for multi-cloud disaster recovery and gets an immediate error! Why, and what Snowflake feature actually handles cross-region / cross-cloud DR?',
        options: [
          'Zero-Copy Cloning ONLY shares metadata pointers inside the **exact same Snowflake account & cloud region**; cross-region/cross-cloud copies require **Snowflake Database Replication & Failover Groups** (`CREATE REPLICATION GROUP`), which physically replicate snapshots incrementally across cloud storage!',
          'Clones work cross-cloud if `COPY GRANTS` is set.',
          'You just need an `XL` warehouse to clone across clouds.',
          'Snowflake cannot replicate across AWS and GCP.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Zero-Copy Cloning relies on pointing to the same underlying cloud object bucket (`S3`/`GCS` in one region). Cross-region or cross-cloud DR physically transfers incremental micro-partition deltas via **Replication / Failover Groups** (supporting AWS <-> GCP <-> Azure seamlessly!).',
          whyOptionsFail: [
            'Verified: Zero-Copy Clone = same account/region instant pointers; Replication/Failover Groups = cross-region/cross-cloud incremental sync.',
            'Metadata pointers cannot span physical AWS S3 US-East and GCP GCS Mumbai!',
            'Warehouse size doesn’t bypass physical cloud-region boundaries.',
            'Snowflake Cross-Cloud Replication natively supports AWS <-> GCP <-> Azure!',
          ],
          interviewerFollowUp:
            'Why do **Failover Groups** replicate not just tables, but also **Roles, Users, Warehouses, and Grants** together when failing over BI apps to another cloud?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-databricks-01',
    setNumber: 30,
    trackId: 'databricks',
    trackSetIndex: 1,
    title: 'Delta Lake `_delta_log`, Optimistic Concurrency, `OPTIMIZE` & Liquid Clustering',
    focusSummary: 'JSON commit files & Parquet checkpoints, Optimistic Concurrency Control (OCC) `ConcurrentAppendException` & row-level concurrency, file compaction (`OPTIMIZE`), Z-Ordering vs Liquid Clustering, and Deletion Vectors.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Reveals the exact file layout and transaction protocol that turn plain cloud-storage Parquet folders into an ACID Lakehouse.',
        explanation:
          'Plain Parquet directories on S3/GCS fail catastrophically under concurrent readers/writers: crashed jobs leave half-written garbage, and concurrent appends corrupt files. **Delta Lake** wraps Parquet data files with an append-only ordered transaction log (**`_delta_log/`**) containing numbered JSON commits (`000000.json`, `000001.json`) and periodic Parquet **Checkpoints** (`000010.checkpoint.parquet`). Modern Delta Lake replaces rigid hive partitioning + Z-Order rewrites with **Liquid Clustering** and **Deletion Vectors** for fast incremental clustering and point updates.',
        keyTerms: [
          {
            term: '`_delta_log` (Commits & Checkpoints)',
            definition: 'Ordered `0000N.json` transaction records listing `add`/`remove` Parquet file actions + stats; every 10 (or configured) commits, Delta compacts prior JSONs into a fast columnar `.checkpoint.parquet` file.',
          },
          {
            term: 'Optimistic Concurrency Control (OCC)',
            definition: 'Writers read snapshot version `v`, write new Parquet files optimistically, and atomically commit `v+1.json`—failing with `ConcurrentAppendException` ONLY if another writer touched overlapping files/partitions in the meantime.',
          },
          {
            term: 'Deletion Vectors (MoR / Soft-Delete Bitmaps)',
            definition: 'Compact Roaring bitmap sidecar files marking 5 deleted/updated rows inside a 500 MB Parquet file without rewriting all 500 MB (`Copy-on-Write` -> `Merge-on-Read`), accelerating `MERGE`/`DELETE` up to 10x!',
          },
          {
            term: 'Liquid Clustering (`CLUSTER BY`)',
            definition: 'Incremental, skew-resistant Hilbert-curve clustering replacing static `PARTITIONED BY` + `ZORDER BY`—letting you change clustering columns anytime without rewriting old historical data!',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Traces a concurrent `ConcurrentAppendException` in Delta Lake and shows how isolation/partition design fixes it.',
        title: 'Why Two Parallel Regional Pipelines Crashed With `ConcurrentAppendException`',
        input: 'Job A runs `MERGE` for `region = "US"`; Job B simultaneously runs `MERGE` for `region = "EU"` on a **non-partitioned** Delta table without Deletion Vectors/Row-Level Concurrency.',
        transformation:
          'Both read snapshot `v=42`. Job A writes `part-us.parquet` and commits `v=43.json` touching general unpartitioned files. When Job B tries committing `v=44.json`, Delta OCC checks whether `v=43` added/removed files intersecting Job B’s read predicate (`region = "EU"`). Since the unpartitioned table had files containing BOTH US & EU rows (Wait—if unpartitioned without row-level concurrency, Job A’s `remove` or blind read conflicts!), Job B aborts with `ConcurrentAppendException`!',
        output: 'Enabling **Liquid Clustering + Row-Level Concurrency (Deletion Vectors)** OR partitioning cleanly by `region` isolates non-overlapping files/rows so both commit concurrently!',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives production Delta Lake layout and tuning standards used by Databricks Staff Engineers.',
        steps: [
          {
            stepTitle: 'Step 1: Replace Rigid High-Cardinality `PARTITIONED BY` With Liquid Clustering',
            detail: 'Partitioning by `(user_id)` or `(country, date, hour)` creates millions of 50 KB small files! Use `CREATE TABLE ... CLUSTER BY (event_date, user_id)` (Liquid Clustering) for automatic ~256 MB–1 GB adaptive files without partition explosion.',
          },
          {
            stepTitle: 'Step 2: Enable Deletion Vectors (`delta.enableDeletionVectors = true`) on Mutable MERGE Tables',
            detail: 'Instead of Copy-on-Write rewriting an entire 512 MB Parquet file to change 3 rows, Deletion Vectors stamp a tiny Roaring bitmap sidecar and defer physical compaction to `OPTIMIZE`.',
          },
          {
            stepTitle: 'Step 3: Never Manually Delete Files From S3/GCS Inside a Delta Directory',
            detail: 'Deleting `.parquet` files behind `_delta_log`’s back corrupts snapshots immediately! Always use SQL `DELETE` + `VACUUM` + `OPTIMIZE`.',
          },
          {
            stepTitle: 'Step 4: Understand `WriteSerializable` vs `Serializable` Isolation',
            detail: 'Default **`WriteSerializable`** allows concurrent blind `INSERT` appends alongside a `DELETE`/`OPTIMIZE` without spurious aborts; strict `Serializable` fails anytime read sets overlap!',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Arms you for Delta Lake internals, concurrency conflicts, and clustering evolution questions.',
        clarifyingChecks: [
          'Are concurrent jobs modifying disjoint partitions/rows (can use **Row-Level Concurrency** / disjoint `replaceWhere`) or touching overlapping keys?',
          'Is the table append-mostly (Liquid Clustering handles time+ID seamlessly) or heavy random single-row updates (enable Deletion Vectors!)?',
          'Did someone accidentally turn on `ZORDER BY` on 6 columns at once (space-filling curves degrade exponentially past 3–4 columns!)?',
        ],
        baselineToOptimal:
          'Baseline uses `PARTITIONED BY (year, month, day, country)` (tiny files), Copy-on-Write full file rewrites per `MERGE`, and weekly full-table `OPTIMIZE ZORDER BY`. Optimal uses **Liquid Clustering (`CLUSTER BY`) + Deletion Vectors + Predictive Optimization** for incremental low-write-amplification layout.',
        commonTraps: [
          'Z-Ordering by 6 columns simultaneously—space-filling locality collapses rapidly beyond 3–4 columns!',
          'Using `ZORDER BY` expecting **incremental** clustering (`ZORDER` must rewrite whole partitions repeatedly; **Liquid Clustering** clusters incrementally!).',
          'Thinking `OPTIMIZE` deletes old uncompacted files right away—`OPTIMIZE` ONLY writes new larger files and logs `remove` actions in `_delta_log`; old physical files remain on disk for Time Travel until **`VACUUM`** removes them!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Delta `_delta_log` Atomic Commit & Checkpoint Mechanics',
        scenarioPrompt:
          'A Delta Lake table accumulates 5,000 small streaming micro-batch commits (`000000.json`..`005000.json`). If a brand-new Spark driver reads this table at version `5000`, must it download and parse all 5,000 JSON files sequentially to know which Parquet files are active?',
        options: [
          'Yes—Delta always replays every JSON from `000000.json` on every query.',
          'No! Every 10 commits (by default, or V2 checkpoints), Delta writes a consolidated **Parquet Checkpoint (`005000.checkpoint.parquet`)**—so readers load the latest checkpoint + only the few JSON commits *after* it in milliseconds!',
          'Spark scans every `.parquet` file header in GCS directly without reading `_delta_log`.',
          'Old JSON files are automatically deleted every 10 commits.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Parquet Checkpoints summarize the full active set of `add` file entries + min/max column stats up to version `N` in fast columnar Parquet format! Readers check `_last_checkpoint` (or list from latest checkpoint) and replay only `N+1..latest` JSONs.',
          whyOptionsFail: [
            'Replaying 100,000 JSON commits would take minutes; Checkpoints prevent this.',
            'Verified: Parquet Checkpoints bound `_delta_log` state reconstruction latency cleanly.',
            'Reading `_delta_log` directly (not raw GCS directory `LIST`) is literally why Delta scales to millions of files with ACID isolation!',
            'Old JSON commits stay for Time Travel until log retention expires (default 30 days).',
          ],
          interviewerFollowUp:
            'Why does Delta’s `_delta_log` also store per-file **`minValues` / `maxValues` JSON stats** inside each `add` action, and when does `delta.dataSkippingNumIndexedCols = 32` silently stop pruning column #45?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Resolving `ConcurrentAppendException` Without Turning Off Isolation',
        scenarioPrompt:
          'Two independent Airflow jobs run concurrently against `events_delta`: Job A runs `DELETE FROM events_delta WHERE event_date = "2026-03-01"`; Job B simultaneously runs `INSERT INTO events_delta SELECT ...` for `"2026-03-02"`. Job B crashes with `ConcurrentAppendException`! Why did they conflict, and what fixes it cleanly?',
        options: [
          'Delta only allows 1 writer per cluster globally.',
          'Job A’s `DELETE` scanned the whole table (read predicate didn’t restrict/prove disjointness, or `events_delta` wasn’t partitioned/row-level-concurrent), overlapping Job B’s appended files! **Partitioning or enabling Row-Level Concurrency (Deletion Vectors)** + explicit `replaceWhere` lets disjoint writers commit concurrently!',
          'Set `spark.databricks.delta.isolationLevel = None`.',
          'Wait 30 minutes between Airflow tasks always.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Under OCC, Delta compares the *files read* by an uncommitted transaction against *files added/modified* by concurrent commits. Adding explicit partition boundaries (`event_date`) or **Row-Level Concurrency (enabled automatically with Deletion Vectors on Photon/DBR)** resolves non-overlapping modifications cleanly without false conflicts.',
          whyOptionsFail: [
            'Delta explicitly supports multi-writer concurrency when writers touch disjoint partitions or rows.',
            'Verified: disjoint partition predicates or Deletion-Vector Row-Level Concurrency resolves `ConcurrentAppendException`.',
            'Delta has no `None` isolation setting—only `Serializable` and `WriteSerializable`.',
            'Serializing independent regional/date jobs wastes cluster utilization needlessly.',
          ],
          interviewerFollowUp:
            'What is the exact difference between **`WriteSerializable`** (Delta default) and **`Serializable`** when an `OPTIMIZE` runs concurrently with a streaming `APPEND`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Deletion Vectors Speeding Up Sparse Point Deletes/Merges',
        scenarioPrompt:
          'Under GDPR, you delete **15 user IDs per day** out of a 4 TB Parquet Delta table (`8,000 x 512 MB` files). Without Deletion Vectors, that tiny 15-row `DELETE` rewrites **120 GB of 512 MB Parquet files (`Copy-on-Write`)** taking 18 minutes! How do **Deletion Vectors** cut that job to <15 seconds?',
        options: [
          'They delete rows lazily in S3 metadata.',
          'Instead of rewriting entire 512 MB Parquet files, Delta writes a tiny **Roaring Bitmap sidecar file (`.bin`)** flagging ONLY the 15 deleted row positions (`Merge-on-Read`)—readers mask those bits on read until the next scheduled `OPTIMIZE` compacts them!',
          'They convert Parquet back to CSV.',
          'They drop the entire file containing the user ID.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Classic Copy-on-Write forces massive write amplification when 1 row changes inside a 512 MB file. **Deletion Vectors** implement fast **Merge-on-Read**: recording deleted physical row indices in compact compressed bitmaps in seconds, deferring physical Parquet compaction to background `OPTIMIZE`.',
          whyOptionsFail: [
            'S3 object metadata doesn’t track individual Parquet row deletions.',
            'Verified: Deletion Vectors eliminate Copy-on-Write amplification on sparse `DELETE`/`UPDATE`/`MERGE`.',
            'Data stays in Parquet.',
            'Deleting an entire 512 MB file would lose 10 million innocent users’ records!',
          ],
          interviewerFollowUp:
            'Once Deletion Vectors accumulate on a table, how do **Predictive Optimization / `OPTIMIZE`** purge those masked deleted rows physically so Time Travel + GDPR compliance actually erase the user’s PII bytes from cloud storage?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Liquid Clustering (`CLUSTER BY`) vs Legacy `PARTITIONED BY` + `ZORDER`',
        scenarioPrompt:
          'Your analytics team originally created a table `PARTITIONED BY (region, event_date)` and ran `OPTIMIZE ZORDER BY (user_id)`. Over time: (1) small regions produce 200 KB tiny-file bloat, and (2) queries shifted to filtering `account_id` instead of `user_id`—meaning changing clustering would require rewriting all 100 TB! Which Delta feature solves ALL three problems?',
        options: [
          '**Liquid Clustering (`CREATE TABLE ... CLUSTER BY (event_date, account_id)`)**: replaces rigid Hive directories with Hilbert-curve incremental clustering, prevents small-partition skew, and lets you **`ALTER TABLE ... CLUSTER BY (new_cols)`** instantaneously without rewriting 100 TB of history!',
          'Add `hour` to `PARTITIONED BY (region, event_date, hour)`.',
          'Run `ZORDER BY (region, event_date, user_id, account_id, tx_id, country)`.',
          'Disable `_delta_log` checkpoints.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Liquid Clustering replaces static Hive directory partitioning AND non-incremental Z-Ordering cleanly: it adapts file sizes automatically across skewed regions, clusters incrementally via Hilbert curves (`OPTIMIZE`), and allows evolving `CLUSTER BY` keys anytime with zero historical backfill rewrite!',
          whyOptionsFail: [
            'Verified: Liquid Clustering (`CLUSTER BY`) supersedes `PARTITIONED BY` + `ZORDER BY` for almost all new Delta tables.',
            'Adding `hour` makes small files 24x WORSE!',
            'Z-Ordering 6 columns degrades multi-dimensional pruning severely and requires full partition rewrites whenever keys change.',
            'Nonsense.',
          ],
          interviewerFollowUp:
            'Wait: why can’t you combine **`PARTITIONED BY`** AND **`CLUSTER BY` (Liquid Clustering)** on the same Delta table—and how does Liquid Clustering still skip whole date ranges cleanly without `date=.../` folders?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: '`OPTIMIZE` File Compaction vs `VACUUM` Physical Cleanup',
        scenarioPrompt:
          'A junior engineer sees 50,000 tiny 1 MB files inflating S3 storage bills, runs `OPTIMIZE bronze_clicks`, and is shocked when **S3 bucket size actually INCREASES by 50 GB** instead of shrinking! Why?',
        options: [
          '`OPTIMIZE` compresses with Gzip instead of Snappy.',
          '`OPTIMIZE` writes brand-new 1 GB compacted Parquet files and marks old tiny files as `remove` in `_delta_log`—but keeps all old physical files on S3 for Time Travel until **`VACUUM`** (after retention period) permanently deletes unreferenced files!',
          '`OPTIMIZE` duplicates rows.',
          'S3 ignores Parquet deletes.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Delta Lake is append-only/MVCC! `OPTIMIZE` creates new compacted files so queries get fast immediately while preserving old snapshots for active readers and Time Travel. Physical S3 space is ONLY reclaimed after `VACUUM table RETAIN 168 HOURS` clears expired files.',
          whyOptionsFail: [
            'Delta defaults to Snappy/Zstd.',
            'Verified: `OPTIMIZE` compacts logical layout (temporarily adding compacted copies); `VACUUM` physically deletes orphaned old files after retention.',
            'Logical row count stays identical.',
            '`VACUUM` invokes S3 batch delete cleanly.',
          ],
          interviewerFollowUp:
            'If `OPTIMIZE` runs daily, why shouldn’t you set `VACUUM ... RETAIN 0 HOURS` right after `OPTIMIZE` in production?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: '`delta.dataSkippingNumIndexedCols` Silent Column Skipping Trap',
        scenarioPrompt:
          'A wide feature-store Delta table has **200 columns**, and column #85 (`merchant_country`) is used heavily in `WHERE merchant_country = "IN"`. Even after clustering/sorting by `merchant_country`, `Explain` shows **0 files skipped**! Checking `TBLPROPERTIES`, no stats were collected on column #85. Why?',
        options: [
          'Delta only indexes the **first 32 columns** (`delta.dataSkippingNumIndexedCols = 32` by default) in `_delta_log` min/max stats to avoid bloating JSON commit files—either reorder key filter columns into the first 32 positions or increase `dataSkippingNumIndexedCols` / `dataSkippingStatsColumns`!',
          'Delta never collects stats on `STRING` columns.',
          'Column names longer than 10 characters are skipped.',
          'Parquet cannot store >50 columns.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Collecting min/max JSON strings for 500 wide columns (especially long text blobs!) blows up `_delta_log` checkpoint memory—so Delta caps default stats collection at the **first 32 columns**! Moving hot filter keys early (or configuring `delta.dataSkippingStatsColumns`) fixes silent pruning failure instantly.',
          whyOptionsFail: [
            'Verified: Delta indexes only the first 32 columns by default (`dataSkippingNumIndexedCols`); put key filter/clustering columns in positions 1–32!',
            'Delta collects min/max prefix stats (first 32 chars) on strings.',
            'Column name length isn’t capped at 10.',
            'Parquet handles thousands of columns.',
          ],
          interviewerFollowUp:
            'Even if `long_url_slug` IS column #2, why might `WHERE long_url_slug = "https://example.com/very/long/path/.../99"` still NOT prune files if two URLs share the first **32 characters**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Z-Order Multi-Column Dilution Beyond 3–4 Columns',
        scenarioPrompt:
          'A developer notices queries filter across 8 different columns occasionally, so they configure `OPTIMIZE events ZORDER BY (col1, col2, col3, col4, col5, col6, col7, col8)`. Why does Z-Ordering 8 columns destroy pruning effectiveness even on `col1`?',
        options: [
          'Z-Order curves interleave bits across all `D` dimensions—with `D = 8`, each column only gets **1/8th of the bit-sorting granularity**, scattering values of `col1` across almost every file and achieving near-zero pruning on any column!',
          'Delta throws a syntax error above 2 columns.',
          'Z-Ordering reverses sort order alphabetically.',
          'Z-Order deletes columns 5–8.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Multi-dimensional space-filling curves (Z-Order / Hilbert) trade single-column locality equally across all included dimensions. Beyond 3–4 high-cardinality filter columns, bit interleaving spreads ranges across every file (`min..max` overlap everywhere!). Pick strictly the top 1–3 high-cardinality query filters.',
          whyOptionsFail: [
            'Verified: keep Z-Order / Liquid Clustering keys to **<= 3–4 genuinely selective filter columns**.',
            'Delta accepts multiple columns syntactically, letting you shoot yourself in the foot silently.',
            'Bit interleaving isn’t alphabetical reversal.',
            'All columns remain intact.',
          ],
          interviewerFollowUp:
            'When choosing between `CLUSTER BY (event_date, user_id)` in Liquid Clustering, why don’t you put a low-cardinality boolean `is_bot` (`2` values) in the clustering key?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Delta Time Travel `VERSION AS OF` vs `TIMESTAMP AS OF`',
        scenarioPrompt:
          'Your ML training pipeline reads `spark.read.option("versionAsOf", 1204).table("features_gold")` for exact reproducibility. Three weeks later, after someone ran `VACUUM features_gold RETAIN 168 HOURS` (7 days), why does reading `versionAsOf = 1204` fail with **`FileNotFoundException`**?',
        options: [
          'Metadata commit `001204.json` still exists in `_delta_log` (default 30-day log retention), **but `VACUUM` physically deleted the underlying Parquet data files** removed before the 7-day retention cutoff!',
          '`versionAsOf` only works for 10 versions.',
          'Spark deleted `_delta_log` completely.',
          'You must pass `timestampAsOf` instead.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Delta Time Travel depends on **BOTH** `_delta_log` metadata (`delta.logRetentionDuration = 30 days`) AND un-vacuumed Parquet data files (`delta.deletedFileRetentionDuration = 7 days`)! Once `VACUUM` clears 7-day-old deleted files, Time Travel beyond 7 days loses its physical data files (use **Delta Shallow/Deep Clones** or raise `deletedFileRetentionDuration` for longer ML reproducibility!).',
          whyOptionsFail: [
            'Verified: `VACUUM` controls physical file survival (default 7 days), which governs actual Time Travel reach.',
            'Hundreds/thousands of versions work if files remain un-vacuumed.',
            'Log retention defaults to 30 days, longer than file retention!',
            '`timestampAsOf` hits the exact same `FileNotFoundException` once physical files are vacuumed.',
          ],
          interviewerFollowUp:
            'If ML teams need guaranteed exact snapshot reproducibility for **1 year** without turning off `VACUUM` on a fast-changing table, how does **`CREATE TABLE snap_2026_q1 DEEP CLONE features_gold VERSION AS OF 1204`** (or Shallow Clone) help—and which one survives `VACUUM` on `features_gold`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Delta Shallow Clone vs Deep Clone Dependency on Source VACUUM',
        scenarioPrompt:
          'An engineer creates a **Shallow Clone** (`CREATE TABLE dev_snap SHALLOW CLONE prod_table VERSION AS OF 900`) to preserve a long-term baseline for 6 months while `prod_table` runs `OPTIMIZE + VACUUM` weekly. After 2 weeks, querying `dev_snap` crashes with missing Parquet files! Why?',
        options: [
          'A **Shallow Clone** copies ONLY `_delta_log` metadata pointers referencing `prod_table`’s underlying Parquet files—so running **`VACUUM` on `prod_table`** has no knowledge of `dev_snap`’s external log and deletes `prod_table`’s old compacted Parquet files right out from under `dev_snap`! Use **Deep Clone** for independent long-lived snapshots.',
          'Shallow Clones self-destruct after 14 days.',
          'Deep Clones don’t copy Parquet files.',
          'Shallow Clones cannot read `VERSION AS OF`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Crucial Delta Lake distinction vs Snowflake Zero-Copy Cloning! In Snowflake, centralized Cloud Services reference-counts shared micro-partitions across clones so `prod` cleanup never deletes blocks still used by `dev`. In open-storage **Delta Lake Shallow Clone**, `prod_table`’s `VACUUM` only inspects `prod_table/_delta_log`—so it WILL delete files still referenced by external `dev_snap` unless you use **Deep Clone** (or keep Shallow Clones strictly short-lived within 7-day retention)!',
          whyOptionsFail: [
            'Verified: Delta Shallow Clones break if the source table `VACUUM`s referenced files; use Deep Clone for durable archival/DR.',
            'They fail specifically when source `VACUUM` sweeps shared files.',
            'Deep Clones physically copy Parquet files + metadata to isolated storage.',
            'Shallow Clones support `VERSION AS OF` cleanly until source vacuums.',
          ],
          interviewerFollowUp:
            'Wait—if you run **`DEEP CLONE`** incrementally every night for Cross-Region Disaster Recovery (`CREATE OR REPLACE TABLE dr_table DEEP CLONE prod_table`), does Delta re-copy the entire 50 TB every night, or only incremental diffs?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Idempotent `MERGE` vs `replaceWhere` Atomic Partition Overwrite',
        scenarioPrompt:
          'A daily batch job recomputes the entire `2026-03-01` partition cleanly from upstream and wants to replace ONLY `dt = "2026-03-01"` inside `sales_delta` without touching other dates. Why is `df.write.option("replaceWhere", "dt = \'2026-03-01\'").mode("overwrite").save(...)` safer than `mode("overwrite")` alone?',
        options: [
          '`mode("overwrite")` without `replaceWhere` (or `partitionOverwriteMode=dynamic`) **deletes ALL dates in `sales_delta` (wiping 5 years of history!)** and replaces the entire table with just `2026-03-01`—whereas **`replaceWhere`** atomically deletes ONLY rows matching `"dt = \'2026-03-01\'"` and validates all written rows match that predicate!',
          '`replaceWhere` turns off ACID transactions.',
          '`mode("overwrite")` defaults to appending.',
          '`replaceWhere` skips writing `_delta_log`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Selective overwrite via `replaceWhere` in Delta Lake executes an atomic single-transaction `remove` (only matching `dt`) + `add` (new files) AND enforces that every written row actually satisfies the `replaceWhere` invariant (failing loudly if bad dates sneak in!).',
          whyOptionsFail: [
            'Verified: `replaceWhere` makes selective partition/predicate backfills atomic, fast, and crash-safe.',
            'It commits atomically inside `_delta_log`.',
            '`overwrite` replaces the whole table unless scoped by `replaceWhere` or dynamic partition overwrite.',
            'It writes a normal atomic `_delta_log` commit.',
          ],
          interviewerFollowUp:
            'Even better: why does explicit **`replaceWhere = "dt = \'2026-03-01\'"`** beat `spark.sql.sources.partitionOverwriteMode = dynamic` when an empty DataFrame happens to have `0` rows for `2026-03-01`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling `SchemaMismatch` (`mergeSchema` vs `overwriteSchema`)',
        scenarioPrompt:
          'Upstream JSON adds a new optional column `campaign_channel` and your streaming append fails with `AnalysisException: A schema mismatch detected when writing to the Delta table`. When should you enable `.option("mergeSchema", "true")` vs rejecting/quarantining?',
        options: [
          'Always set `overwriteSchema = true` on every append.',
          'Use **`mergeSchema = true`** ONLY when additive, backward-compatible new columns are intentionally expected (bronze/auto-evolving layers)—never blindly on strict Gold tables where accidental upstream typos (`userId` -> `userid`) or destructive type changes (`INT -> STRING`) should fail CI/contract checks!',
          '`mergeSchema` automatically drops old columns missing from the batch.',
          'Delta tables forbid adding columns after creation.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Schema Enforcement is one of Delta Lake’s core safety nets! `mergeSchema=true` enables safe *additive* schema evolution (adding nullable columns) in Bronze/ingestion, while strict schema enforcement in Gold catches upstream breaking renames/typos before dashboards break.',
          whyOptionsFail: [
            '`overwriteSchema=true` ONLY works with `overwrite` mode and silently replaces the entire table schema—dangerous on appends!',
            'Verified: use `mergeSchema` deliberately on additive Bronze layers, and keep strict Schema Enforcement on curated Silver/Gold.',
            '`mergeSchema` preserves existing columns (fills `NULL` for new rows missing them); it never drops columns.',
            'Additive evolution is natively supported.',
          ],
          interviewerFollowUp:
            'How do you **rename or drop a column** cleanly in Delta Lake without rewriting 50 TB of historical Parquet files (`Column Mapping`)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Delta Column Mapping (`delta.columnMapping.mode = name`) for Metadata-Only Renames/Drops',
        scenarioPrompt:
          'Legal requires dropping `customer_ssn` or renaming `cust_id` -> `customer_id` on a 60 TB Delta table. Previously, `ALTER TABLE DROP COLUMN` forced rewriting all 60 TB of Parquet files! Which Delta table property allows **`DROP COLUMN` and `RENAME COLUMN` as instant metadata-only `_delta_log` operations**?',
        options: [
          'Setting `delta.columnMapping.mode = \'name\'` (decoupling logical column names in `_delta_log` from physical Parquet column IDs/names), combined with `REORG TABLE ... APPLY (PURGE)` later if physical PII bytes must be scrubbed!',
          'Setting `delta.appendOnly = true`.',
          'Converting to CSV.',
          'Running `VACUUM RETAIN 0 HOURS`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Classic Parquet couples logical schema directly to physical column names inside each file. Delta **Column Mapping (`name` mode)** assigns stable internal `id` / `physicalName` mappings in `_delta_log`, making `RENAME` and `DROP COLUMN` instant O(1) metadata edits (and `REORG TABLE ... APPLY (PURGE)` rewrites files asynchronously if physical erasure is required for compliance!).',
          whyOptionsFail: [
            'Verified: Delta Column Mapping enables instant metadata-only `RENAME`/`DROP COLUMN`, plus `REORG` for compliance purge.',
            '`appendOnly` blocks updates/deletes, unrelated to column renames.',
            'Irrelevant.',
            '`VACUUM` only deletes unreferenced old files, not columns inside live files.',
          ],
          interviewerFollowUp:
            'Why is turning on `delta.columnMapping.mode = \'name\'` a **one-way upgrade** (raises `minReaderVersion`) that older third-party Parquet readers might not read directly without Delta/Iceberg UniForm support?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Delta Change Data Feed (`delta.enableChangeDataFeed = true`)',
        scenarioPrompt:
          'You want downstream Gold tables to consume **row-level `INSERT` / `UPDATE` (`_preimage`, `_postimage`) / `DELETE` changes** from a `silver_orders` table that receives `MERGE` upserts—because standard Delta Streaming throws an error by default whenever the source table receives non-append `UPDATE`s or `DELETE`s! What Delta feature enables incremental CDC reading from `silver_orders`?',
        options: [
          'Enable **`delta.enableChangeDataFeed = true`** (`CDF`) and read with `.option("readChangeFeed", "true")` (inspecting `_change_type`: `insert`, `update_preimage`, `update_postimage`, `delete`)!',
          'Set `skipChangeCommits = true` (Wait—why is `skipChangeCommits` dangerous here?!).',
          'Re-read the whole 10 TB `silver_orders` table every 5 minutes.',
          'Disable `_delta_log`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Standard `readStream` on a Delta table assumes append-only sources and aborts on `UPDATE`/`DELETE` unless `ignoreChanges`/`skipChangeCommits` is set—and `skipChangeCommits` **skips entire updated commits silently**! **Change Data Feed (CDF)** records compact row-level change logs (`_change_type`, `_commit_version`) so downstream aggregations update accurately and incrementally.',
          whyOptionsFail: [
            'Verified: CDF (`enableChangeDataFeed = true`) turns any mutable Delta table into a lossless incremental CDC source.',
            '`skipChangeCommits` literally drops updated/deleted commits without propagating changes downstream—corrupting Gold metrics!',
            'Full scans burn massive compute needlessly.',
            'Impossible.',
          ],
          interviewerFollowUp:
            'Wait: if `silver_orders` uses **Deletion Vectors** + `CDF`, where do the `_change_type` rows get stored during `UPDATE`/`DELETE`, and does CDF increase storage slightly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Predictive Optimization & Automatic File Size Tuning (`autoOptimize`)',
        scenarioPrompt:
          'Streaming jobs writing every 30 seconds create thousands of 2 MB files inside `bronze_iot`, slowing reads to a crawl. Which **write-time** Delta table properties coalesce small partitions *before* committing without waiting for a separate nightly `OPTIMIZE` job?',
        options: [
          '`delta.autoOptimize.optimizeWrite = true` (coalesces Spark output partitions per commit into ~128 MB blocks via dynamic shuffle) and `delta.autoOptimize.autoCompact = true` (or Databricks **Predictive Optimization** for managed Unity Catalog tables)!',
          '`delta.logRetentionDuration = 0`.',
          '`spark.sql.shuffle.partitions = 10000`.',
          '`delta.checkpointInterval = 1`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`optimizeWrite` runs a lightweight adaptive coalesce just before writing Parquet (turning 200 x 1 MB micro-tasks into 2 x 100 MB files!), while `autoCompact` / Predictive Optimization keeps file sizes healthy continuously as data arrives.',
          whyOptionsFail: [
            'Verified: `optimizeWrite` + `autoCompact` (or Unity Catalog Predictive Optimization) cures the small-file problem at write time.',
            'Shrinks log history, doesn’t merge Parquet files.',
            '10,000 shuffle partitions creates 10x MORE tiny files!',
            'Forces checkpointing every single commit, slowing writes down.',
          ],
          interviewerFollowUp:
            'Why might you **disable `optimizeWrite`** on a sub-5-second ultra-low-latency streaming write (`trigger(processingTime=\'5 seconds\')`) and rely on asynchronous `autoCompact` / `OPTIMIZE` instead?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Checking Delta History & Auditing Who Deleted Data (`DESCRIBE HISTORY`)',
        scenarioPrompt:
          'Monday morning, an analyst reports missing rows in `dim_customers`. How do you inspect every commit’s timestamp, user/notebook/job ID, operation (`MERGE`, `DELETE`, `VACUUM`), and exact `numDeletedRows` metrics in 1 SQL command?',
        options: [
          '`DESCRIBE HISTORY dim_customers;`',
          '`SELECT * FROM dim_customers;`',
          '`SHOW PARTITIONS dim_customers;`',
          '`VACUUM dim_customers DRY RUN;`',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`DESCRIBE HISTORY` reads `_delta_log` commit metadata cleanly, exposing `version`, `timestamp`, `userName`, `operation`, `operationParameters` (including the exact `WHERE` predicate!), and `operationMetrics` (`numDeletedRows`, `numOutputRows`)—letting you pinpoint the bad version and `RESTORE TABLE dim_customers TO VERSION AS OF ...`!',
          whyOptionsFail: [
            'Verified: `DESCRIBE HISTORY` + `RESTORE TABLE ... TO VERSION AS OF` provides instant auditability and rollback.',
            'Only shows current data.',
            'Only lists partition columns.',
            'Lists unreferenced files eligible for deletion, not commit audit history.',
          ],
          interviewerFollowUp:
            'When you run **`RESTORE TABLE dim_customers TO VERSION AS OF 84`**, does Delta delete commit versions `85..90` from history, or append a brand-new commit version `91`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Delta `UniForm` (Universal Format) Reading Delta Tables From Iceberg / Hudi Engines',
        scenarioPrompt:
          'Your Data Platform runs Databricks/Spark writing **Delta Lake**, yet an analytics team relies on **Snowflake** and **BigQuery BigLake**, which prefer **Apache Iceberg** metadata—and copying 100 TB into two separate tables is rejected. How does **Delta Lake `UniForm`** solve dual-format compatibility with zero data duplication?',
        options: [
          'UniForm asynchronously generates **lightweight Iceberg/Hudi metadata manifests** alongside `_delta_log` pointing to the **exact same Parquet files** (`delta.universalFormat.enabledFormats = \'iceberg\'`), so Snowflake/BigQuery/Trino read live snapshots as Iceberg with zero file duplication!',
          'UniForm converts Parquet into JSON rows automatically.',
          'UniForm copies all 100 TB twice into two buckets.',
          'UniForm disables ACID transactions.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because Delta, Iceberg, and Hudi ALL wrap immutable Parquet files inside metadata manifests, **Delta UniForm** writes tiny Iceberg metadata JSON/Avro manifests pointing to the *same* Parquet data files (requires `columnMapping.mode = \'name\'`)—eliminating 2x storage and ETL sync lag across lakehouse engines!',
          whyOptionsFail: [
            'Verified: Delta UniForm writes open Iceberg/Hudi metadata pointers over shared Parquet data files.',
            'Data stays in Parquet.',
            'Zero data file duplication occurs!',
            'Delta ACID commits remain fully active.',
          ],
          interviewerFollowUp:
            'What property MUST be enabled (`delta.columnMapping.mode = \'name\'` + Iceberg compatibility checks) before Delta UniForm can emit valid Iceberg metadata?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Clustered File Skew & Target File Size in `OPTIMIZE`',
        scenarioPrompt:
          'After running `OPTIMIZE large_table`, you notice files range around `1 GB` each, which works well for cold archival scans—yet interactive Photon point-lookup queries got *slower* because reading 1 row now caches huge 1 GB chunks! What Delta setting tunes optimal compacted file size dynamically?',
        options: [
          '`delta.targetFileSize` (e.g., `128mb` or `256mb`, or leaving Databricks **Auto-Tuned File Sizes by workload** enabled rather than forcing massive 1 GB–4 GB files on interactive MERGE/point-lookup tables!).',
          '`spark.sql.files.maxPartitionBytes = 10GB`.',
          'Disabling Parquet compression.',
          'Setting `numPartitions = 1`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'There’s a real read-vs-write trade-off in file size: `1 GB` files are great for full-table OLAP scans, whereas heavy point lookups / `MERGE` tables perform much better with `64–256 MB` files (faster min/max pruning, smaller `MERGE` rewrite blast radius!).',
          whyOptionsFail: [
            'Verified: tune `delta.targetFileSize` (64–256 MB for selective lookups/merges vs 512 MB–1 GB for sequential scans).',
            '10 GB partitions cause OOMs and worse concurrency.',
            'Disabling compression bloats disk I/O 5x.',
            '1 partition kills cluster parallelism.',
          ],
          interviewerFollowUp:
            'How does **Adaptive File Size** in Databricks automatically shrink target compacted file sizes as a table grows or receives frequent `MERGE` updates?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Generated Columns & Partition Pruning Without Manual Redundancy',
        scenarioPrompt:
          'Users always filter `WHERE event_ts >= \'2026-03-01 00:00:00\'`, while your table is partitioned/clustered by `event_date = CAST(event_ts AS DATE)`. If analysts forget to also type `AND event_date >= \'2026-03-01\'`, they accidentally full-scan! How does Delta’s **`GENERATED ALWAYS AS`** solve this transparently?',
        options: [
          'Defining `event_date DATE GENERATED ALWAYS AS (CAST(event_ts AS DATE))` lets Delta’s query engine **automatically infer and push down `event_date` partition pruning** whenever anyone filters ONLY on `event_ts`!',
          'Generated columns run Python UDFs on every read.',
          'Generated columns forbid indexing `event_ts`.',
          'Only SQLite supports `GENERATED ALWAYS AS`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Because Delta knows the monotonic functional relationship `event_date = CAST(event_ts AS DATE)` right in the table DDL, its optimizer automatically derives an `event_date` filter whenever a query filters `event_ts`—preventing forgotten partition filters!',
          whyOptionsFail: [
            'Verified: Delta Generated Columns automatically propagate `event_ts` predicates onto `event_date` partitions.',
            'They evaluate deterministically at write time and prune via metadata at read time.',
            '`event_ts` remains fully intact.',
            'Delta Lake natively optimizes partition pruning on monotonic Generated Columns.',
          ],
          interviewerFollowUp:
            'Wait: if a team migrates from `PARTITIONED BY (event_date)` to **Liquid Clustering (`CLUSTER BY (event_ts)`)**, why don’t you even need an extra generated `event_date` column anymore?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Idempotent Streaming Writes Into Delta Using `txnAppId` & `txnVersion`',
        scenarioPrompt:
          'A custom non-Spark batch/micro-batch Python job (without Spark Structured Streaming checkpoints) writes batches into a Delta table and crashes right before marking batch `#402` complete in its own state DB. Rerunning batch `#402` would normally append duplicates! Which two Delta write options make arbitrary retry writes **strictly idempotent**?',
        options: [
          '`txnAppId` (identifying the writer app) + **`txnVersion` (monotonic batch ID `#402`)**: Delta commits both inside `_delta_log`’s `txn` action and **automatically skips/ignores** any retry carrying a `txnVersion <= last committed version` for that `txnAppId`!',
          '`mergeSchema = true` + `overwriteSchema = true`.',
          '`ignoreDeletes = true`.',
          '`checkpointLocation = "/tmp"`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Delta Lake natively supports transactional idempotency tokens (`txnAppId` + `txnVersion`) directly inside `_delta_log` (`SetTransaction` action)—allowing Spark batch jobs, foreachBatch sinks, and `delta-rs` writers to retry crashes with exact at-most-once commit guarantees!',
          whyOptionsFail: [
            'Verified: `txnAppId` + `txnVersion` leverages Delta’s built-in `_delta_log` transaction deduplication.',
            'Schema options do not deduplicate retried batches.',
            'Unrelated.',
            'Ephemeral `/tmp` checkpoints get wiped on pod restart.',
          ],
          interviewerFollowUp:
            'If a `foreachBatch` streaming sink updates **TWO separate Delta tables** inside one micro-batch, why should each table check its own `txnAppId`/`txnVersion` (e.g., `(app_id_tableA, batch_id)`)?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Delta Lake `CONSTRAINT`s (`NOT NULL` & `CHECK`) vs Silent Null Poisoning',
        scenarioPrompt:
          'Upstream bugs occasionally emit `amount = -999` or `order_id IS NULL` into your `silver_orders` Delta table, poisoning downstream financial totals. Unlike traditional warehouses (BigQuery/Snowflake) where constraints are mostly unenforced metadata, how does Delta Lake handle `CHECK` and `NOT NULL` constraints?',
        options: [
          'Delta enforces **`NOT NULL` and `ALTER TABLE ADD CONSTRAINT valid_amt CHECK (amount >= 0)` strictly at write time**, atomically failing any `INSERT`/`MERGE` transaction containing violating rows (zero partial dirty writes)!',
          'Delta ignores `CHECK` constraints completely.',
          'Delta silently replaces negative amounts with `0`.',
          'Constraints run once a month via `VACUUM`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Delta enforces `NOT NULL` and SQL `CHECK` invariants atomically on every commit—aborting bad batches cleanly before `_delta_log` advances rather than letting corrupt nulls leak into Gold dashboards.',
          whyOptionsFail: [
            'Verified: Delta enforces `NOT NULL` and `CHECK` invariants transactionally at commit time.',
            'Unlike Snowflake/BigQuery PKs, Delta `NOT NULL` and `CHECK` ARE actively enforced!',
            'Fail-loudly prevents silent distortion.',
            'Checked inline during every write.',
          ],
          interviewerFollowUp:
            'When you DON’T want 1 bad negative row to block 999,999 valid rows from landing in Silver, how do **Delta Live Tables (DLT) Expectations** (`EXPECT ... ON VIOLATION DROP ROW` / quarantine) improve on hard `CHECK` failures?',
        },
      },
    ],
  }),
];
