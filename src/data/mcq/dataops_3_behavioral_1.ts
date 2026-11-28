import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const DATAOPS_3_BEHAVIORAL_1_SETS: McqSet[] = [
  buildMcqSet({
    id: 'mcq-dataops-03',
    setNumber: 47,
    trackId: 'dataops',
    trackSetIndex: 3,
    title: 'Terraform State Locking, Data Observability, Source-to-Target Recon & Masking',
    focusSummary: 'Terraform remote GCS state locking, preventing accidental BigQuery/GCS destruction (`prevent_destroy`), CI/CD Workload Identity Federation, Four Pillars of Data Observability, Source-to-Target hash/sum reconciliation, and BigQuery Dynamic Data Masking / Row-Level Access.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Teaches how Data Platform teams manage cloud infrastructure safely via Terraform, enforce zero-leak PII governance, and monitor silent data rot across hundreds of tables.',
        explanation:
          'Even flawless SQL fails if someone clicks `Delete Dataset` in the GCP Console, stores `terraform.tfstate` on a laptop, commits long-lived JSON Service Account keys to GitHub, or ships raw `email`/`SSN` columns straight into shared BI schemas. Enterprise DataOps combines **remote state-locked Terraform + Workload Identity Federation**, **BigQuery Policy Tags + Dynamic Data Masking**, **Four-Pillar Data Observability (Freshness, Volume, Schema, Distribution)**, and **automated Source-to-Target reconciliation**.',
        keyTerms: [
          {
            term: 'Terraform Remote GCS State + Native Object Locking',
            definition: 'Storing `terraform.tfstate` in a versioned private **GCS Bucket** (`backend "gcs"`) so every engineer shares one source of truth, and GCS conditional object locks prevent two concurrent `terraform apply` runs from corrupting Cloud resources simultaneously!',
          },
          {
            term: 'Workload Identity Federation (Keyless CI/CD)',
            definition: 'Allowing GitHub Actions / Cloud Build to exchange a short-lived OIDC JWT token directly for temporary GCP IAM tokens—eliminating dangerous exported static `.json` Service Account private key files completely!',
          },
          {
            term: 'BigQuery Column-Level Policy Tags & Dynamic Data Masking',
            definition: 'Tagging sensitive columns (`ssn`, `email`, `salary`) with Dataplex/Data Catalog taxonomy tags so Finance sees `123-45-6789`, Support sees `***-**-6789` (**SHA-256 / Last-4 Dynamic Masking**), and Marketing gets `NULL`—using **one shared table** with zero duplicate ETL copies!',
          },
          {
            term: 'Data Observability (Freshness, Volume, Schema, Distribution + Lineage)',
            definition: 'Continuous automated anomaly detection over warehouse `INFORMATION_SCHEMA` metadata + column stats catching silent volume drops, schema breaks, and late deliveries across 1,000+ tables automatically without hand-writing 5,000 bespoke rules.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Illustrates how Policy Tags + Dynamic Data Masking satisfy GDPR/HIPAA without duplicating 50 masked table copies.',
        title: 'Securing One `fact_patients` Table Across Doctors, Billing & Data Science',
        input: 'Hospital warehouse holds `prod.fact_patients` (`patient_id`, `full_name`, `ssn`, `zip_code`, `diagnosis_code`). Doctors need cleartext, Billing needs hashed IDs + masked SSN last-4, and ML Analysts need `SHA-256` pseudonyms.',
        transformation:
          'Attach **Dataplex Policy Tags (`pii_high`, `pii_identifier`)** directly onto `full_name` and `ssn` inside Terraform, and attach **Data Masking Rules** per IAM group: `role/doctors` -> Unmasked; `role/billing` -> `DEFAULT_MASKING_VALUE` / `LAST_FOUR_CHARACTERS`; `role/ml_science` -> `SHA256` deterministic hash!',
        output: 'Zero duplicate table ETL pipelines, consistent `JOIN` capability for ML scientists via deterministic `SHA256`, and strict auditability in Cloud Audit Logs.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Provides the DataOps infrastructure, observability, and security implementation playbook.',
        steps: [
          {
            stepTitle: 'Step 1: Lock Remote Terraform State + Add `lifecycle { prevent_destroy = true }` on Stateful Data',
            detail: 'Put `backend "gcs"` with Object Versioning enabled, never run `apply` from local laptops without PR `plan` review, and add `prevent_destroy = true` on production BigQuery datasets, Cloud SQL instances, and GCS data lakes!',
          },
          {
            stepTitle: 'Step 2: Enforce Keyless Auth Everywhere (Workload Identity & Service Account Impersonation)',
            detail: 'Disable Service Account JSON key creation via Organization Policy (`iam.disableServiceAccountKeyCreation`); wire GitHub OIDC -> Workload Identity Federation with short-lived scoped tokens.',
          },
          {
            stepTitle: 'Step 3: Automate Metadata-First Observability (`INFORMATION_SCHEMA` + Statistical Monitors)',
            detail: 'Query `INFORMATION_SCHEMA.TABLE_STORAGE` / `PARTITIONS` for $0 metadata freshness & row-count anomalies across *every* table first, reserving expensive full-column scans for critical Tier-1 tables.',
          },
          {
            stepTitle: 'Step 4: Run Automated Source-to-Target Reconciliation After Migrations/Loads',
            detail: 'Never trust `"job exited 0"`: compare row counts, `SUM(financial_cents)`, `MIN/MAX(ts)`, and sampled row checksums (`SHA256(CONCAT(...))`) across Legacy <-> BigQuery before cutting traffic.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Prepares you for Terraform disasters, secret-leak scenarios, column/row governance, and migration verification questions.',
        clarifyingChecks: [
          'What happens if two CI pipelines run `terraform apply` simultaneously or someone deletes a resource block in Terraform?',
          'Can analysts still `JOIN` across customer tables if PII identifiers are masked (`SHA-256` deterministic hash vs randomized `NULL`)?',
          'Can `INFORMATION_SCHEMA` catch row-volume drops for **$0**, or must we scan 10 TB of table data?',
        ],
        baselineToOptimal:
          'Baseline keeps `tfstate` in Git, uses exported JSON keys, maintains 3 duplicated copies of PII-masked tables, and checks migration success via row count only. Optimal uses versioned GCS state + `prevent_destroy`, Workload Identity Federation, BigQuery Policy Tag Dynamic Masking, metadata-first observability, and deterministic aggregate/checksum recon.',
        commonTraps: [
          'Validating a Teradata -> BigQuery migration using **Row Count ONLY** -> misses silent decimal truncation (`NUMERIC` rounding), UTF-8 mojibake corruption, and UTC timezone shifts completely!',
          'Committing `terraform.tfstate` into Git -> leaks database passwords/tokens stored inside state JSON AND causes catastrophic state rollbacks across branches!',
          'Using `lifecycle { prevent_destroy = true }` thinking it blocks `bq rm` in the GCP Console -> `prevent_destroy` ONLY stops `terraform destroy`! Console deletion requires strict **IAM separation + BigQuery Table Snapshots / Time Travel**!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Terraform State Corruption From Local `tfstate` & Concurrent Applies',
        scenarioPrompt:
          'Two Data Platform engineers run `terraform apply` simultaneously from their laptops—one using a stale local `terraform.tfstate` checked into Git yesterday. Terraform creates duplicate GCS buckets, overwrites IAM bindings on `prod_warehouse`, and leaves state out of sync! What standard Terraform setup eliminates local state drift and concurrent race conditions?',
        options: [
          'Commit `terraform.tfstate` on every commit with `-force`.',
          'Configure a **shared Remote Backend (`backend "gcs"` with Object Versioning enabled)** supporting **native state locking**—and execute `terraform plan` on PRs and **`terraform apply` exclusively from an automated CI/CD runner** serialized per environment!',
          'Delete `terraform.tfstate` after every apply.',
          'Run `terraform apply -refresh=false` everywhere.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Local or Git-committed `tfstate` files cause catastrophic drift, expose secrets in Git history, and lack distributed mutex locking. Remote GCS backend with **state locking** prevents concurrent writes, Object Versioning lets you recover corrupted state, and CI/CD serialization enforces peer-reviewed PR plans before Prod changes.',
          whyOptionsFail: [
            'Git `tfstate` suffers constant merge conflicts and permanently embeds plaintext secret attributes in Git history!',
            'Verified: Remote versioned GCS backend + state locking + serialized CI `plan/apply` prevents state races.',
            'Deleting `tfstate` orphans all live cloud resources so Terraform tries to recreate or fails on everything next run.',
            '`-refresh=false` masks real cloud drift rather than solving concurrent state locking.',
          ],
          interviewerFollowUp:
            'Wait: if a CI job gets killed mid-`apply` leaving the remote state lock stuck, how do engineers inspect and safely clear the lock without causing corruption?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: '`prevent_destroy` vs True Blast-Radius Protection Against Accidental Dataset Drops',
        scenarioPrompt:
          'You add `lifecycle { prevent_destroy = true }` to your `google_bigquery_dataset.prod_core` Terraform resource. Later, an engineer with `roles/bigquery.admin` accidentally runs `bq rm -r -f prod_core` in Cloud Shell (or someone deletes the `.tf` file completely)! Why did `prevent_destroy` fail to save `prod_core`, and what **real** safeguards protect production datasets?',
        options: [
          'You needed to put `prevent_destroy = true` twice.',
          '`prevent_destroy` is strictly a **client-side Terraform CLI guardrail** (it fails if you delete the resource block entirely OR bypass Terraform via GCP Console/`bq` CLI)! Real protection requires **least-privilege IAM** (no human holds standing `bigquery.admin` in Prod—use break-glass JIT!), **immutable cross-project Scheduled Table Snapshots**, and automated **`terraform plan` deletion checks in CI**!',
          'Enable `force_destroy = true` instead.',
          'Move production tables into `/tmp`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A subtle but crucial Terraform truth: `lifecycle { prevent_destroy = true }` only aborts `terraform apply` when the block *stays in `.tf` and would be destroyed/replaced*—if an engineer deletes the `.tf` block or drops via Console/`bq`, Terraform cannot stop them! Real resilience combines strict **IAM least privilege (no standing `admin` drop permissions)** + **BigQuery Time Travel (7d) + Cross-Project Snapshots**!',
          whyOptionsFail: [
            'Terraform syntax only has one boolean.',
            'Verified: Pair CI plan checks + strict non-destructive Prod IAM + cross-project scheduled Snapshots/Time Travel.',
            '`force_destroy = true` specifically *allows* Terraform to wipe non-empty buckets/datasets effortlessly—the exact opposite!',
            'Non-existent concept for cloud datasets.',
          ],
          interviewerFollowUp:
            'BigQuery Time Travel defaults to 7 days—why do you STILL need **periodic cross-project/cross-region exports or snapshots** if a compromised admin account deletes the entire GCP project or dataset?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Keyless CI/CD via Workload Identity Federation vs Exported JSON Keys',
        scenarioPrompt:
          'Security audits your GitHub Actions data-deployment repo and finds a `GCP_SA_KEY` secret holding a **never-expiring Service Account `.json` private key** with `roles/editor`! Why is that a severe breach risk, and what GCP standard replaces JSON keys completely?',
        options: [
          'Rotate the `.json` file manually once every 5 years.',
          'Replace static JSON keys with **Workload Identity Federation (OIDC)**—GitHub Actions trades its short-lived cryptographic OIDC token (scoped strictly to your exact `org/repo` + `main` branch!) for a temporary 1-hour IAM access token on a **least-privilege Service Account**, leaving zero persistent private keys anywhere!',
          'Encrypt the `.json` file with ZIP password `"1234"`.',
          'Store the JSON key directly in a public `README.md`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Long-lived exported Service Account JSON private keys are the #1 cloud credential leak vector—never expiring until rotated and valid from anywhere on Earth if stolen! **Workload Identity Federation** verifies GitHub’s signed OIDC claim (`attribute.repository == "org/repo"`, `ref == "refs/heads/main"`) and issues ephemeral short-lived tokens with zero static keys!',
          whyOptionsFail: [
            '5-year static keys give attackers up to 5 years of undetected silent access.',
            'Verified: OIDC Workload Identity Federation + narrow branch/repo claims + least-privilege IAM eliminates static keys.',
            'Weak ZIP passwords don’t replace short-lived OIDC federation.',
            'Public credentials lead to instant cryptocurrency mining compromise within minutes.',
          ],
          interviewerFollowUp:
            'Even with Workload Identity Federation, why should a **Pull Request from a forked branch** NEVER be permitted to assume your Production Terraform Service Account?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Dynamic Data Masking (`SHA-256` Hash vs Redact) Preserving Joins Without Exposing PII',
        scenarioPrompt:
          'Analytics teams need to compute **distinct user retention & cohort joins** (`COUNT(DISTINCT email)`) across `fct_orders` and `fct_support_tickets`—yet Compliance forbids exposing raw `customer_email` (`alice@acme.com`) to general analysts! If you mask `email` with constant `"REDACTED"`, every user collapses into 1 row! Which BigQuery Dynamic Data Masking rule satisfies BOTH privacy and distinct joins?',
        options: [
          'Mask `customer_email` to `NULL` for analysts.',
          'Attach a Policy Tag with a **Deterministic Hash Masking Rule (`SHA-256`)** (or salted HMAC tokenization upstream) for the `analysts` IAM group—returning unique opaque hashes like `9f86d081...` so `JOIN`s and `COUNT(DISTINCT)` stay 100% exact while raw PII stays hidden (and Finance/Support still see unmasked/Last-4)!',
          'Sort rows alphabetically and replace emails with row numbers `1, 2, 3`.',
          'Give every analyst full cleartext PII and tell them `"don’t look"`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Replacing PII with constant `"REDACTED"` or `NULL` breaks foreign-key `JOIN`s and `COUNT(DISTINCT)` completely! BigQuery’s **`SHA-256` Dynamic Data Masking** (or upstream secret-salted HMAC tokenization against dictionary brute-forcing!) yields deterministic pseudonyms across all tagged tables while letting privileged Compliance/Support roles read cleartext on the exact same table.',
          whyOptionsFail: [
            'Masking to `NULL` destroys `COUNT(DISTINCT)` and turns `JOIN`s into empty/mismatched sets.',
            'Verified: Policy Tag + `SHA-256` / salted HMAC masking preserves exact joins & cardinality while hiding cleartext PII.',
            'Row numbers differ between `fct_orders` and `fct_support_tickets`, breaking cross-table joins!',
            'Compliance frameworks (GDPR/SOC2/HIPAA) enforce technical access controls, not honor systems.',
          ],
          interviewerFollowUp:
            'Security bonus: why can plain unsalted **`SHA256(email)`** still be vulnerable to a **dictionary attack**—and how does **secret-salted `HMAC-SHA256` / Cloud DLP Crypto-Deterministic Tokenization** close that loophole?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Source-to-Target Migration Reconciliation Beyond Naive `COUNT(*)`',
        scenarioPrompt:
          'Migrating a 40-TB banking ledger from **Oracle/Teradata** to **BigQuery**, your cutover script validates `COUNT(*) == COUNT(*)` (`142,889,012 == 142,889,012`) and declares victory! Two days later Audit discovers **$4.2M of rounding discrepancies** (`DECIMAL(18,4)` coerced to `FLOAT64`), 12,000 corrupted Unicode customer names, and `-5 hour` EST timestamp shifts! What reconciliation suite catches all 3 before cutover?',
        options: [
          'Check `COUNT(*)` twice.',
          'Run automated **Multi-Dimensional Validation (`Data Validation Tool / DVT`)**: 1) `COUNT(*)`; 2) exact **Grouped Numeric Sums / Min / Max (`SUM(CAST(amount AS NUMERIC))`)**; 3) **Categorical Null & Distinct Counts**; and 4) **Canonical Row-Level Checksums (`FARM_FINGERPRINT` / `SHA256` over formatted fields + explicit UTC ISO-8601 timestamps)** across Source and BigQuery!',
          'Inspect the top 10 rows visually in Excel.',
          'Verify only that BigQuery file byte sizes match Oracle.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`COUNT(*)` is necessary but wildly insufficient—it passes even if every single dollar column got divided by 100 or shifted 5 hours! Cloud Consulting teams use **Google Cloud Data Validation Tool (`DVT`)** comparing row counts, grouped exact fixed-point `NUMERIC` sums (`NUMERIC`/`BIGNUMERIC`—never `FLOAT64` for money!), null rates, and canonical row hashes across Source <-> Target.',
          whyOptionsFail: [
            'Checking `COUNT(*)` twice verifies zero column semantics, precision, encoding, or timezones.',
            'Verified: Multi-dimensional DVT checks (counts + exact `NUMERIC` sums + nulls + row hashes/UTC alignment) catch precision/encoding/TZ bugs pre-cutover.',
            '10 rows out of 142 million proves nothing.',
            'Columnar Parquet/Capacitor storage compression uses completely different byte sizes than Oracle blocks.',
          ],
          interviewerFollowUp:
            'Why should financial ledger amounts in BigQuery ALWAYS migrate to **`NUMERIC` / `BIGNUMERIC`** (fixed-point decimal) instead of **`FLOAT64`**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: '$0 Metadata-First Data Observability via `INFORMATION_SCHEMA`',
        scenarioPrompt:
          'You want Freshness and Volume anomaly monitoring across **1,800 warehouse tables** in BigQuery. A naive Python daemon runs `SELECT COUNT(*), MAX(updated_at) FROM table` on all 1,800 tables every 15 minutes—costing **$9,000/month** in BigQuery scans! How do observability tools monitor thousands of tables cleanly for pennies?',
        options: [
          'Drop monitoring down to 3 tables only.',
          'Query BigQuery’s **`INFORMATION_SCHEMA.TABLE_STORAGE` / `INFORMATION_SCHEMA.PARTITIONS` / `JOBS_BY_PROJECT`** metadata tables first (essentially **$0** and sub-second!) to capture table `last_modified_time`, exact `total_rows`, and `total_logical_bytes` across all 1,800 tables—reserving column-level statistical SQL probes strictly for Tier-1 curated tables!',
          'Switch all tables to CSV so `ls -l` shows size.',
          'Run `SELECT *` once a day instead.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'BigQuery (`PARTITIONS`, `TABLE_STORAGE`) and Snowflake (`ACCOUNT_USAGE.TABLES`) maintain real-time row counts, byte sizes, and last-modified timestamps natively in metadata views! Reading `INFORMATION_SCHEMA` gives instant **Freshness + Volume observability across 1,800 tables at near-zero compute cost**.',
          whyOptionsFail: [
            'Leaving 1,797 tables dark invites silent upstream pipeline stalls.',
            'Verified: Metadata-first `INFORMATION_SCHEMA` monitoring delivers broad Volume & Freshness coverage at ~$0 cost.',
            'External CSVs sacrifice columnar query performance, ACID safety, and governance.',
            'Daily `SELECT *` still scans entire tables needlessly and delays outage detection up to 24 hours.',
          ],
          interviewerFollowUp:
            'Wait: what **subtle blind spot** does `INFORMATION_SCHEMA.PARTITIONS.last_modified_time` have if a scheduled dbt DAG re-runs empty (`0 new rows`) and overwrites an empty table?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Row-Level Access Policies (`CREATE ROW ACCESS POLICY`) Replacing Per-Customer Views',
        scenarioPrompt:
          'Your B2B SaaS analytics platform serves **350 enterprise tenants** from a `fact_usage` table (`10 TB`). Currently DataOps maintains **350 separate Looker datasets/views** (`v_usage_acme`, `v_usage_globex`, ...), and Terraform takes 40 minutes just to plan 350 views! What native BigQuery feature serves **all 350 tenants from 1 table** with cryptographic isolation?',
        options: [
          'Ask tenants to add `WHERE tenant_id = "acme"` nicely in their SQL.',
          'Create **BigQuery Row-Level Access Policies (`CREATE ROW ACCESS POLICY ... FILTER USING (tenant_id = ...)`)** mapped to tenant IAM groups/service principals—or an **Authorized View** backed by a `(user_principal -> allowed_tenant_ids)` entitlement table—enforced natively on every query with **one** single table!',
          'Create 350 redundant full physical copies of the 10 TB table (`3,500 TB`!).',
          'Disable IAM completely.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '**BigQuery Row Access Policies** (and entitlement-joined Authorized Views) enforce tenant isolation at the **storage query engine layer** on a single shared `fact_usage` table—eliminating 350 redundant view specs and 350x storage duplication while guaranteeing zero cross-tenant leakage!',
          whyOptionsFail: [
            'Client-side `WHERE` filters have zero security enforcement.',
            'Verified: Native Row-Level Access Policies / Authorized Views scale cleanly to hundreds of tenants on 1 physical table.',
            '350 physical copies multiply storage and ETL pipelines by 350x.',
            'Disabling IAM exposes every customer’s data publicly.',
          ],
          interviewerFollowUp:
            'When using **Row Access Policies** on BigQuery tables, what subtle gotcha happens with **`BigQuery BI Engine` or cached query results** vs standard table permissions?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'PII Leakage Into Staging Logs, Error Messages & Dead-Letter Queues',
        scenarioPrompt:
          'Your warehouse enforces Policy Tags cleanly on `prod` tables—yet Security still finds customer **`SSNs` and `credit_card` strings sitting unencrypted** inside **Cloud Logging / Airflow Logs** and the **BigQuery `dlq_failed_rows` table**! Why did PII leak there, and how do you plug those blind spots?',
        options: [
          'Turn off all application logging globally.',
          'A failing Dataflow/Python task logged the **entire raw input JSON record** (`logger.error(f"Bad row: {row}")`) and sent raw unmasked payloads to `dlq_failed_rows`! Enforce **structured log scrubbing** (log *only* non-PII `event_id` + error code, never raw payloads!), encrypt/redact DLQ payloads (or apply identical strict **IAM + short 7-day TTL + Policy Tags** on DLQ tables)!',
          'Rename `dlq_failed_rows` to `misc_logs`.',
          'Keep Policy Tags only on `mart_` tables and leave `raw`/`dlq` open.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Security breaches in Data Platforms disproportionately happen in **shadow copies**: stack-trace error logs, dead-letter queues, temporary GCS staging buckets, and `dev` clones! Never dump raw payload dicts into stdout/logs (`event_id` only), treat DLQs with **strict Prod-level IAM + short expiration**, and scrub PII early!',
          whyOptionsFail: [
            'Eliminating all logs blinds engineering during incidents; structured non-PII logs (`event_id`, `error_type`) are both safe and debuggable!',
            'Verified: Never log raw records to stdout; govern DLQs & staging buckets with strict IAM, masking, and tight TTLs.',
            'Security through obscurity (`misc_logs`) fails every compliance audit.',
            'Leaving `raw` or `dlq` wide open completely negates `mart_` Policy Tags.',
          ],
          interviewerFollowUp:
            'How do you ALSO prevent **Prod PII from leaking into Developer Sandboxes (`dev` / `staging`)** when engineers need realistic data to debug pipelines?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Preventing Runaway Cloud Spend With Billing Budgets + Query Quota Guardrails',
        scenarioPrompt:
          'During a Friday experiment, an intern runs an unpartitioned `SELECT * FROM prod.raw_telemetry` inside an automated Python retry loop (`while True`), racking up **$14,000 in BigQuery on-demand scan fees** over the weekend before Monday morning! Which 3 preventative controls stop runaway billing *before* Monday?',
        options: [
          'Wait for the monthly PDF invoice on the 1st of next month.',
          '1) Set **BigQuery Custom Quotas** (`QueryUsagePerDay` / `QueryUsagePerUserPerDay` hard TB caps per project/user); 2) Require **`--maximum_bytes_billed`** or **Slot-Capped Reservations (Autoscale max slots)**; 3) Wire **Cloud Billing Budgets -> Pub/Sub -> automated Slack/Circuit-breaker webhook** on rapid spend burn!',
          'Give everyone `Owner` IAM so they can see billing charts.',
          'Turn off Cloud Monitoring.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Cloud Billing email alerts alone are too slow (can lag hours!) and don’t stop an active `while True` loop! Combining hard **BigQuery `QueryUsagePerUserPerDay` quota caps**, **slot reservation ceilings**, and **Billing Pub/Sub anomaly hooks** cuts off runaway weekend loops deterministically.',
          whyOptionsFail: [
            'Monthly invoices arrive up to 30 days too late.',
            'Verified: Hard `QueryUsagePerUserPerDay` quotas + Reservation ceilings + Billing Pub/Sub alerts cap blast radius.',
            'Making everyone `Owner` breaks least-privilege security completely.',
            'Disabling monitoring removes all visibility.',
          ],
          interviewerFollowUp:
            'Why is **GCP `Billing Budget Alert`** alone NOT a hard spending shutoff—and why do teams use BigQuery `QueryUsagePerDay` / Reservation caps instead for hard enforcement?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Catching Silent Volume Drops With Rolling Day-of-Week Seasonality (`Z-Score`)',
        scenarioPrompt:
          'Your ecommerce order pipeline drops **35% every Saturday & Sunday** naturally, then rebounds Monday. When you set a naive static Data Observability threshold (`alert if rows < 80,000`), it pages on-call **every single Saturday**, yet misses a real **40% Tuesday outage** (`110,000` -> still above `80,000`)! What statistical baseline fixes weekday/weekend false alarms?',
        options: [
          'Disable all volume alerting.',
          'Compare today’s count against a **Day-of-Week Seasonal Baseline (`same weekday over prior 8–12 weeks`) using robust `Median / MAD` or seasonal `Z-score`**—alerting when Tuesday deviates >3σ from past **Tuesdays**, and Saturday compares cleanly against past **Saturdays**!',
          'Lower static threshold to `rows < 100`.',
          'Alert only if `rows == 0`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Static thresholds ignore weekly business seasonality (`B2B` drops 70% on weekends; retail spikes Fridays!). Seasonal weekday-matched baselines (`Tuesday vs last 8 Tuesdays`, ideally using outlier-resistant `Median ± k*MAD` excluding holidays) detect a 40% Tuesday drop immediately with near-zero Saturday noise!',
          whyOptionsFail: [
            'No volume alerting lets silent pipeline truncations go unseen for days.',
            'Verified: Weekday-seasonal (`Median / MAD`) volume baselines catch real Tuesday drops without noisy weekend pages.',
            '`rows < 100` misses a 95% partial outage!',
            'Partial ingestion breaks (`50%` of Kafka partitions down) never hit `0` rows.',
          ],
          interviewerFollowUp:
            'What happens to your `"same weekday over last 8 weeks"` baseline on **Black Friday / Thanksgiving / Diwali**—and how do mature observability setups avoid false-paging or poisoning the next 8 weeks afterward?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Terraform Drift Detection (`terraform plan --detailed-exitcode`)',
        scenarioPrompt:
          'During an emergency 3:00 AM SEV-1 outage, an SRE manually edits a BigQuery dataset IAM binding and bumps a Cloud Composer worker count directly in the **GCP Console (`ClickOps`)** to restore service—then forgets to update Terraform `.tf` files! Three weeks later someone adds an unrelated tag in Terraform and **accidentally wipes out the 3 AM hotfix, bringing SEV-1 back**! How does DataOps eliminate silent ClickOps drift?',
        options: [
          'Ban hotfixes during 3 AM SEV-1 outages.',
          'Run a **nightly scheduled Drift Detection CI job (`terraform plan -detailed-exitcode`)** alerting the team whenever live cloud state diverges from Git `.tf`—and make **importing/codifying any ClickOps hotfix back into `.tf` a mandatory post-incident closure item**!',
          'Run `terraform apply -auto-approve` blindly every night (overwriting unmerged hotfixes!).',
          'Delete Terraform and manage 500 resources by hand in Console.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'During emergencies, fast Console mitigation happens—what causes the *repeat* outage 3 weeks later is un-reconciled **ClickOps Drift**! Scheduled `terraform plan -detailed-exitcode` (exit code `2` = drift detected!) flags divergence within 24 hours so engineers codify fixes cleanly in Git before the next unrelated PR clobbers them!',
          whyOptionsFail: [
            'Delaying a 3 AM SEV-1 mitigation slows MTTR; the fix is reconciling afterward, not blocking emergency recovery.',
            'Verified: Nightly `terraform plan -detailed-exitcode` drift checks + post-incident `.tf` reconciliation keep Git as true source of truth.',
            'Blind nightly `auto-approve` would silently revert emergency hotfixes at midnight!',
            'Manual Console management doesn’t scale, audit, or replicate across environments.',
          ],
          interviewerFollowUp:
            'Wait: why is **`roles/bigquery.dataOwner` or `google_bigquery_dataset_iam_policy`** (`authoritative`) way more dangerous in Terraform than **`google_bigquery_dataset_iam_member`** (`additive`) during ClickOps drift?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Column-Level Lineage Impact Analysis Before Breaking Schema Changes',
        scenarioPrompt:
          'An upstream software team plans to deprecate `legacy_sku_code` in their Postgres `products` table. Before approving the migration, your DataOps lead asks: *"Exactly which downstream executive Looker tiles and ML features derive from `legacy_sku_code` across 4 intermediate dbt layers?"* What capability answers this in 5 seconds instead of manual `grep` guesswork?',
        options: [
          'Ask 50 analysts in `#general` Slack.',
          '**Automated Column-Level Lineage (Dataplex / DataHub / OpenLineage / SQLMesh / dbt Explorer)**: parses compiled SQL ASTs + execution query logs (`JOBS_BY_PROJECT`) to trace `src.products.legacy_sku_code -> stg -> int -> mart -> Looker metric` end-to-end!',
          'Drop the column in Prod and see who files Jira tickets.',
          'Print `SELECT *` schemas in Excel.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Table-level lineage says `products` touches `mart_sales`—even if `legacy_sku_code` isn’t used there—causing false alarms or missed nested renames (`legacy_sku_code AS item_id`)! **SQL AST + OpenLineage Column-Level Lineage** traces every rename/transform hop cleanly to exact dashboards & features.',
          whyOptionsFail: [
            'People forget legacy reports built 2 years ago by folks who left the company.',
            'Verified: Automated Column-Level Lineage (OpenLineage / Dataplex / DataHub / SQLMesh) reveals true blast radius immediately.',
            'Scream-testing breaks critical dashboards without migration notice.',
            'Static Excel spreadsheets drift out of date immediately.',
          ],
          interviewerFollowUp:
            'Why is combining **static SQL AST lineage (dbt/SQLGlot)** WITH **runtime warehouse audit-log lineage (`JOBS_BY_PROJECT`)** far more complete than dbt lineage alone?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Data Contracts Between Upstream Software Services & Data Platform',
        scenarioPrompt:
          'Backend microservices own an `OrderPlaced` Protobuf/Kafka event. Twice this quarter, a backend dev casually changed `discount_cents` from `int64` to nullable string `"$5.00"` or removed `currency`, crashing the Dataflow/BigQuery streaming sink at 2 AM! How do **Data Contracts** push schema enforcement left to the producer repo?',
        options: [
          'Write defensive `TRY_CAST` everywhere and silently turn bad currencies into `NULL`.',
          'Define a **versioned explicit Data Contract (Protobuf / Avro + Schema Registry with `BACKWARD` compatibility)** inside Git—enforcing **CI Schema Compatibility Checks on every Producer microservice PR** + automated producer team ownership alerts on contract violations!',
          'Ask backend engineers nicely to Slack Data Engineering before changing code.',
          'Drop the Kafka cluster and scrape HTML pages.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Data outages start when producers treat analytics pipelines as invisible side effects! **Producer-Side Data Contracts** (Protobuf/Avro + Schema Registry `BACKWARD` compatibility checks right in the backend CI pipeline) make breaking `int64 -> string` PRs fail *inside the microservice’s own CI* before ever reaching Kafka or 2 AM Dataflow!',
          whyOptionsFail: [
            'Blind `TRY_CAST` turns `"$5.00"` into `NULL`, silently under-reporting millions in discounts!',
            'Verified: CI-enforced Protobuf/Avro Schema Registry contracts prevent upstream breaking changes before deploy.',
            'Verbal Slack reminders always fail under sprint deadline pressure.',
            'Scraping HTML breaks real-time streaming guarantees completely.',
          ],
          interviewerFollowUp:
            'Wait: if Backend legitimately NEEDS to replace `discount_cents (int)` with `discount_details (struct)` under `BACKWARD` compatibility, what **Expand-and-Contract** steps avoid breaking Dataflow?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'GDPR Right-to-Erasure (`DELETE` Compliance) Across Immutable Parquet Data Lakes',
        scenarioPrompt:
          'Under GDPR Article 17, a European user requests permanent deletion of all personal records within 30 days. Your raw archive holds **1.4 PB of immutable gzipped JSON/Parquet files in GCS** (`300,000` daily files), and rewriting petabytes nightly to delete 12 user IDs costs $40,000/month! What architecture solves GDPR deletion cleanly at low cost?',
        options: [
          'Tell Legal deleting from GCS Parquet is impossible and ignore GDPR.',
          '**Crypto-Shredding (Per-User Encryption Keys) OR Lakehouse (`Iceberg`/`Delta`) Partitioned Deletes + Decoupled PII Vault**: keep behavioral analytics pseudonymous (`user_token`) in petabyte Parquet while storing raw PII **encrypted with a per-user DEK in KMS/BigQuery PII Vault**—so deleting `user_42`’s DEK or vault row renders all historical petabyte PII unrecoverable instantly (paired with periodic Lakehouse `DELETE` compaction)!',
          'Rewrite all 1.4 PB of historical GCS files daily using a Python loop.',
          'Delete only the latest day’s file and leave 5 years of history intact.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Rewriting 1.4 PB of raw immutable files every week for 12 GDPR requests destroys data lake economics! Decoupling/isolating PII into a small mutable **PII Vault (`user_token <-> PII`)** OR **Crypto-Shredding (encrypting PII payloads with a `user_id`-specific key)** + Lakehouse `Iceberg/BigQuery` batched `DELETE`s achieves fast, auditable, ultra-low-cost GDPR compliance!',
          whyOptionsFail: [
            'Ignoring GDPR risks fines up to 4% of global annual revenue.',
            'Verified: PII Vault separation / Crypto-Shredding + periodic Iceberg/BigQuery deletion handles GDPR at petabyte scale cleanly.',
            'Rewriting 1.4 PB daily is financially and operationally ruinous.',
            'Leaving 5 years of unredacted raw PII violates Right-to-Erasure completely.',
          ],
          interviewerFollowUp:
            'Even after running `DELETE FROM iceberg_table WHERE user_id = 42`, what **Iceberg/Delta maintenance step** (`expire_snapshots` / `VACUUM`) is STILL required so the deleted user’s bytes aren’t recoverable in old data files?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Terraform Module Reuse Across `dev` / `staging` / `prod` Without Divergent Drift',
        scenarioPrompt:
          'A team maintains 3 copy-pasted Terraform folders (`envs/dev/main.tf`, `envs/staging/main.tf`, `envs/prod/main.tf`), 1,500 lines each. Someone adds a BigQuery audit-log sink in `dev` and `staging` yet forgets `prod`—and `staging` runs different Composer IAM roles than `prod`, causing Prod-only deploy failures! How should multi-environment Terraform be structured?',
        options: [
          'Deploy straight to `prod` and delete `dev` and `staging`.',
          'Extract shared infrastructure patterns into **versioned, parameterized Terraform Modules (`modules/data_platform_core`)**—and keep `envs/{dev,staging,prod}` as tiny thin variable wrappers (`terraform.tfvars`) pinning the exact same module version (promoting immutable module tags `v1.4.0 -> dev -> staging -> prod`)!',
          'Share ONE single state file and overwrite `prod` when testing `dev`.',
          'Use bash `sed` scripts to sync the 3 copy-pasted folders manually.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Copy-pasted environment HCL inevitably drifts! **Versioned reusable Terraform modules** let `dev`, `staging`, and `prod` instantiate identical topology, IAM bindings, and Policy Tags while injecting small thin `.tfvars` overrides (`slot_cap`, `retention_days`)—and pinning module semver tags lets `dev -> staging -> prod` promote safely without accidental `prod` mutations!',
          whyOptionsFail: [
            'Skipping `dev`/`staging` guarantees untested production breaks.',
            'Verified: Versioned shared Terraform modules + thin per-env `.tfvars` + separate remote state files eliminate env divergence.',
            'Sharing one state file across dev and prod risks destroying Prod during a `dev` destroy!',
            'Manual `sed` sync scripts break constantly and miss drift.',
          ],
          interviewerFollowUp:
            'Why must **`dev`, `staging`, and `prod` STILL maintain separate `tfstate` buckets/prefixes** even when sharing the exact same Terraform module code?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Protecting Non-Prod `dev` Environments With Synthetic / Anonymized Prod Subsets',
        scenarioPrompt:
          'Engineers ask for a copy of **Production `users` & `payments` tables** inside their `dev` BigQuery project so they can test new dbt models with realistic distributions. Giving `dev` raw Prod PII exposes production customer secrets to lower-security dev laptops and CI runners! How do DataOps teams supply realistic `dev` test data safely?',
        options: [
          'Copy raw Prod `users` directly into `dev` and hope nobody leaks it.',
          'Build an automated **Sanitized / Synthetic Dev Seed Pipeline**: extract a **1% deterministic entity-consistent sample** from Prod, **deterministically mask/tokenize or synthesize PII (`email`, `phone`, `address`) via Cloud DLP / Faker** inside a secure Prod-perimeter job, and publish ONLY clean anonymized data into `dev`!',
          'Give developers empty 0-row tables in `dev`.',
          'Let developers invent random 3-row CSVs missing edge cases.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Developers need realistic skew, nulls, and referential integrity (`user_42` in `orders` matches `user_42` in `users`)—NOT real customer names or SSNs! An automated **entity-sampled + DLP-anonymized** snapshot gives realistic statistical shape and FK integrity inside `dev` with **zero raw PII exposure**.',
          whyOptionsFail: [
            'Copying raw PII into less-locked-down `dev`/laptops violates SOC2/GDPR/PCI immediately.',
            'Verified: Referentially consistent deterministic sampling + PII anonymization/synthesis gives safe, realistic `dev` testing.',
            '0-row tables miss join skew, bad UTF-8, and weird edge-case distributions completely.',
            'Toy 3-row CSVs fail to surface real-world nulls and cardinality bugs.',
          ],
          interviewerFollowUp:
            'How does **deterministic hashing on the sample key** (`WHERE MOD(ABS(FARM_FINGERPRINT(user_id)), 100) = 0`) keep `dev` `users` and `dev` `orders` **referentially intact** across a 1% sample?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Immutable Infrastructure Containers for Python/Dataflow CI Reproducibility',
        scenarioPrompt:
          'A Dataflow pipeline works cleanly on an engineer’s laptop (`Python 3.11`, `apache-beam 2.58`), yet fails inside Prod Cloud Composer / Dataflow workers because `pip install -r requirements.txt` pulled a **newly released unpinned transitive dependency** (`numpy 2.0` breaking `pyarrow`) on Tuesday morning! What DataOps packaging habit makes builds 100% deterministic?',
        options: [
          'Always use unpinned `requirements.txt` (`pandas`, `numpy`) so you get surprise upgrades daily.',
          'Pin **exact cryptographic hashes / lockfiles (`uv.lock` / `poetry.lock` / `pip-compile`)** and bake **immutable versioned Flex Template / Docker images** tagged by Git SHA (`gcr.io/proj/beam-etl:a1b2c3d`) tested in Staging before promoting the exact same digest to Prod!',
          'SSH into live Dataflow worker VMs and run `pip install`.',
          'Disable CI automated builds.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Unpinned `pip install` at runtime makes every deployment a roulette wheel against PyPI releases! Fully locked dependencies (`uv.lock` / `pip-compile`) baked into **immutable SHA-tagged Docker containers / Dataflow Flex Templates** guarantee Staging and Prod execute byte-for-byte identical binaries!',
          whyOptionsFail: [
            'Unpinned dependencies cause silent breaking upgrades in production at random times.',
            'Verified: Lockfiles + immutable Git-SHA-tagged Docker / Flex Template images guarantee bit-for-bit reproducibility.',
            'Autoscaling Dataflow VMs are ephemeral—SSH changes vanish immediately on next worker scale-up.',
            'Disabling CI worsens drift and runtime failures.',
          ],
          interviewerFollowUp:
            'Wait: when baking custom dependencies into a **Dataflow Flex Template Docker image**, how does that ALSO dramatically slash worker startup latency compared to `--requirements_file`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Automated Schema Drift Alerting vs Auto-Mutating Downstream Marts',
        scenarioPrompt:
          'A SaaS ingestion connector (`Fivetran`) syncs Salesforce into BigQuery `raw.sf_leads` with automatic schema evolution (`ADD COLUMN`). Yesterday Salesforce admins added 3 custom fields; your ingestion stayed up cleanly, yet downstream analysts want immediate awareness without letting upstream column renames silently wipe dashboards. How do you configure schema drift governance across `raw` vs `mart`?',
        options: [
          'Fail the entire raw ingestion pipeline every time Salesforce adds any harmless optional field.',
          'Apply **Layer-Appropriate Schema Governance**: allow **additive non-breaking columns** cleanly in `raw` (emitting a Data Observability alert + lineage diff) while enforcing **strict `contract: {enforced: true}` + explicit column projection** at curated **`mart` / public layers** so removals/type flips fail fast without corrupting dashboards!',
          'Automatically run `SELECT *` into every executive dashboard.',
          'Ignore all column deletions until Looker throws red errors.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Schema changes have two completely different blast radii! Halting `raw` ingestion on every new optional CRM field stops data landing unnecessarily; instead, ingest `raw` smoothly (with observability alerts for removals/type changes) while putting **rigid contracts** at the curated **`mart`** boundary!',
          whyOptionsFail: [
            'Breaking raw EL ingestion whenever CRM admins add an optional tag causes constant avoidable ingestion outages.',
            'Verified: Tolerate additive evolution in `raw` (with alerts), enforce strict Contracts at `mart` consumption boundaries.',
            '`SELECT *` propagates upstream chaos straight into executive BI.',
            'Ignoring deletions breaks production dashboards silently.',
          ],
          interviewerFollowUp:
            'When an upstream source **changes a column type incompatibly** (`INT -> STRING`, e.g., zip codes `"02139"`), how does BigQuery/Fivetran handle the collision in `raw` cleanly?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Dead-Letter Queue (DLQ) Replay & Poison-Pill Alerting Loop',
        scenarioPrompt:
          'Your streaming ingestion pipeline has a Pub/Sub -> Dataflow -> BigQuery **`dlq_events` table** storing unparseable payloads. Over 6 months, nobody ever monitored or replayed `dlq_events`—and today you discover **2.4 million valid customer checkouts ($18M GMV)** got routed there because of one minor optional field format change! What 3 DataOps practices keep DLQs alive rather than "black holes"?',
        options: [
          'Delete `dlq_events` so nobody sees the 2.4M missing rows.',
          '1) **Alert on DLQ Volume / Ratio SLO** (page immediately if DLQ rate jumps > `0.1%` or sustained spike!); 2) Tag every DLQ row with **`error_code`, `pipeline_version`, and original `raw_payload`**; 3) Maintain a tested **one-click/scripted DLQ Replay pipeline** into idempotent BigQuery targets once the parser fix deploys!',
          'Route DLQ messages straight back into the exact same failing input topic immediately with zero fix (`infinite hot loop`).',
          'Print DLQ counts once a year.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'An unmonitored DLQ is just a **silent data loss graveyard**! Treating DLQ spike alerts as Tier-1 incidents, preserving exact `raw_payload` + failure reason, and maintaining a verified idempotent replay job turns schema surprises from permanent $18M losses into clean zero-loss recoveries.',
          whyOptionsFail: [
            'Deleting the DLQ turns reversible outages into permanent data destruction.',
            'Verified: DLQ rate alerts + diagnostic metadata + tested idempotent replay keep DLQs from becoming black holes.',
            'Blindly looping broken payloads straight back into the failing parser creates a 100%-CPU infinite poison-pill storm!',
            'Annual checks discover $18M holes way too late.',
          ],
          interviewerFollowUp:
            'When replaying **2.4 million 3-month-old DLQ checkouts** back into your idempotent silver/gold pipeline, what downstream BigQuery partition filter trap could accidentally drop those replayed rows?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Audit Logging & Compliance Evidence in Regulated Data Platforms (`Cloud Audit Logs`)',
        scenarioPrompt:
          'A fintech regulator asks: *"Prove exactly which engineer or service queried `prod_pii.customer_tax_ids`, from which IP/project, and which exact SQL statement ran on March 14 at 14:22 UTC."* Where does Google Cloud store immutable tamper-evident query access evidence without manual wrapper scripts?',
        options: [
          'Ask engineers to keep personal bash histories.',
          '**GCP Cloud Audit Logs (`Data Access` + `Admin Activity` audit logs)** routed to a **locked, retention-protected Cloud Logging Bucket / dedicated Audit BigQuery Sink** (with **`INFORMATION_SCHEMA.JOBS_BY_ORGANIZATION`** for fast SQL query attribution)!',
          'Store `SELECT` statements in Slack `#data-team`.',
          'Rely on browser Chrome history.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Enabling **Data Access Audit Logs (`DATA_READ` / `DATA_WRITE`)** routed via an immutable **Log Sink** (with Bucket Lock retention policy in GCS or protected BigQuery Audit project that even Data Admins cannot alter!) captures every `bq query`, Storage Read API stream, and Policy Tag check cryptographically.',
          whyOptionsFail: [
            'Local bash histories are mutable, incomplete, and bypass UI/API calls.',
            'Verified: GCP Data Access Audit Logs -> retention-locked Log Sink + `INFORMATION_SCHEMA.JOBS` gives audit-grade proof.',
            'Slack lacks automated complete query logging.',
            'Browser history captures neither API/Python queries nor SQL text.',
          ],
          interviewerFollowUp:
            'Why must your **Audit Log Sink destination project** live in a **separate security-isolated GCP project** where Prod Data Admins have **zero delete permissions**?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-behavioral-01',
    setNumber: 48,
    trackId: 'behavioral',
    trackSetIndex: 1,
    title: 'Consulting Ambiguity, Pushing Back on Unscalable Client Architectures & SLAs',
    focusSummary: 'Google Cloud Consulting DE scenarios: handling vague executive asks ("give us real-time AI"), pushing back constructively with TCO & latency math, navigating conflicting client stakeholders, scoping realistic MVPs, and negotiating pragmatic SLAs.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Trains the exact Consulting & Senior Staff Engineer judgment Google Cloud Consulting (PSO) interviewers test—turning messy client politics, vague buzzwords, and impossible budgets into trusted, pragmatic architectures.',
        explanation:
          'In **Google Cloud Consulting**, technical brilliance alone fails if you blindly build whatever unscalable architecture a client VP asks for in Week 1! Clients routinely demand **"sub-second real-time streaming + 100% accuracy + zero cloud cost"** for a dashboard analysts only open every Monday at 9 AM—or insist on lifting-and-shifting 400 legacy Informatica mappings as-is instead of modernizing into BigQuery ELT. Interviewers look for **Consultative Empathy + First-Principles Clarifying Questions + Data-Backed Pushback (TCO & Latency Math) + Phased Value Delivery**.',
        keyTerms: [
          {
            term: 'Consultative Pushback ("Yes, And / Trade-off Matrix")',
            definition: 'Never saying *"That’s a terrible idea"* flatly; instead **validating the business goal** first, presenting **2–3 concrete options with hard TCO/latency/maintenance numbers**, and recommending the best-fit path collaboratively.',
          },
          {
            term: 'Latency-Cost Frontier (Batch vs Micro-Batch vs Streaming)',
            definition: 'Matching pipeline SLA strictly to the **human or system decision cadence**: 15-minute BigQuery micro-batch often delivers 99% of business value at **10% of the cost & operational complexity** of 24/7 Dataflow streaming!',
          },
          {
            term: 'Thin-Slice Production MVP (Vertical Value Slice)',
            definition: 'Delivering 1 end-to-end high-impact use case (`Ingestion -> BigQuery Gold -> Looker/ML -> CI/Monitoring`) in **Weeks 1–4** to build client trust and uncover hidden schema realities early, rather than spending 6 months building an abstract "framework" with zero live data.',
          },
          {
            term: 'Lift-and-Shift vs Modernize-on-Landing',
            definition: 'Recognizing when replicating legacy on-prem patterns (`stored proc loops`, `row-by-row cursors`) verbatim onto Cloud destroys performance and inflates cloud spend—guiding the client to refactor high-value bottlenecks cleanly.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Models an actual senior consulting response turning a bloated "$40K/mo real-time streaming" demand into a $2K/mo high-trust win.',
        title: 'Reframing a Client VP’s "We Need Real-Time Streaming Everything" Mandate',
        input: 'Retail client VP says in kickoff: *"Put all 180 SAP & ERP batch tables onto Kafka + Dataflow Streaming for real-time dashboards by Friday. Budget is tight."*',
        transformation:
          '1) **Uncover true decision cadence**: Ask *"Which specific operational action changes within 5 seconds vs daily?"* -> Discover **177 tables** feed morning Finance/Supply-Chain reports (need 6 AM daily!), while **only 2** (`warehouse_inventory`, `checkout_fraud`) genuinely act sub-minute.\n2) **Present Trade-Off Matrix**: Full 180-table streaming = `~$38K/mo` + high maintenance; **Hybrid Architecture** (Dataflow Streaming for the 2 real-time feeds + Cloud Composer/BigQuery incremental micro-batch for the 178 analytical tables) = `~$3.5K/mo` + ships 3x faster!',
        output: 'VP feels heard, saves **$400K+/yr**, hits the critical inventory SLA early, and promotes you to trusted technical advisor.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives a repeatable 4-step behavioral framework for Consulting & Stakeholder scenarios.',
        steps: [
          {
            stepTitle: 'Step 1: Listen & Clarify the Underlying Business Outcome Before Designing Tech',
            detail: 'Translate vague buzzwords (*"real-time AI data mesh"*) into measurable constraints: decision cadence, freshness SLA, concurrent users, data sensitivity, and realistic budget/team skills.',
          },
          {
            stepTitle: 'Step 2: Quantify Options Objectively (TCO, Complexity, Risk, Speed-to-Value)',
            detail: 'Avoid ego debates (`"Spark is cooler"`). Put crisp trade-offs on one slide: Option A (Full Streaming: $X/mo, Y engineers to operate), Option B (Hybrid Micro-Batch: $0.1X/mo, ships in 3 weeks).',
          },
          {
            stepTitle: 'Step 3: De-Risk With a Narrow Vertical Pilot (Never Big-Bang Cutovers)',
            detail: 'Pick 1–2 highest-ROI tables/workflows, ship end-to-end with CI/CD & validation, measure real cloud slot cost, and use real benchmarks to win stakeholder buy-in for Phase 2.',
          },
          {
            stepTitle: 'Step 4: Align on Explicit Shared Ownership & Runbooks Before Handover',
            detail: 'A consulting engagement fails if the platform collapses the week consultants roll off! Train the client team during build (`pair-programming`, `runbooks`, `SLOs`) rather than tossing a black box over the wall.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Helps you pick the strongest, highest-ownership Google Cloud Consulting answer among subtle behavioral distractors.',
        clarifyingChecks: [
          'Does an option blindly say "Yes" to harmful technical debt OR aggressively lecture the client without empathy?',
          'Does the answer propose measurable discovery, data-backed trade-offs, and phased risk reduction?',
          'Does it leave the client team **self-sufficient** (enablement + runbooks) rather than permanently dependent on consultants?',
        ],
        baselineToOptimal:
          'Weak answers either blindly build client anti-patterns ("customer is always right"), escalate aggressively behind teammates’ backs, or vanish after writing clever code with zero client enablement. Optimal answers diagnose root business need, quantify TCO/risk options respectfully, deliver incremental vertical value, and co-build capability with client engineers.',
        commonTraps: [
          'Over-engineering a petabyte streaming/Kubernetes stack for a **500 GB / once-a-day BI problem** because it sounds impressive on a resume!',
          'Escalating directly to the client’s CIO before having a respectful 1-on-1 data-backed discussion with the local client tech lead!',
          'Building 100% of the pipeline secretly in a consulting silo without pairing with the client engineers who must maintain it after Month 3!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Pushing Back Respectfully on Unnecessary 24/7 Streaming Scope',
        scenarioPrompt:
          'During Week 1 of a Google Cloud Consulting engagement, the client VP insists: *"Every one of our 120 ERP & CRM tables must stream sub-second via Kafka + Dataflow Streaming into BigQuery!"* On discovery, their source Oracle ERP only dumps nightly batch CSVs at 2 AM and analysts open Looker once a morning—plus they have only **2 junior SQL analysts** to maintain everything! What is the strongest consulting response?',
        options: [
          'Say *"Okay, we’ll build 120 Kafka + Dataflow streaming jobs immediately"* since the client asked for it.',
          'Validate their desire for fresh, reliable insights, then **map source cadence to decision SLA** (`Oracle dumps nightly` + `morning BI` = sub-second streaming adds **$0 freshness** while multiplying cost and Java/Beam maintenance burden!)—proposing a **2-Option Trade-off Matrix** recommending **Scheduled BigQuery/dbt Incremental ELT** for the 118 batch tables and streaming *only* for any genuinely real-time event feed!',
          'Tell the VP bluntly that their idea makes no engineering sense and refuse the project.',
          'Build 120 Dataflow streaming jobs polling empty CSV directories every 100ms anyway.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'True consulting leadership means protecting the client from burning budget and hiring burdens on architectures their upstream source and business cadence don’t support! Pairing empathy (`"I love the goal of reliable morning dashboards"`) with clear TCO/operations trade-offs earns deep executive trust.',
          whyOptionsFail: [
            'Blind order-taking leaves the client with an expensive, brittle 120-job streaming cluster that 2 junior SQL analysts cannot operate once you leave!',
            'Verified: Align SLA to upstream reality, present a clear TCO/ops comparison, and recommend fit-for-purpose ELT vs selective streaming.',
            'Dismissive arrogance destroys executive trust immediately.',
            'Polling empty directories every 100ms burns pure wasted cloud spend for zero freshness gain.',
          ],
          interviewerFollowUp:
            'What if the VP replies: *"Actually, next quarter we ARE upgrading 3 critical inventory tables to real-time Pub/Sub CDC"*—how do you design Phase 1 so adding real-time later stays effortless?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling Conflicting Metric Definitions Across Sales & Finance Stakeholders',
        scenarioPrompt:
          'You are modeling `mart_monthly_revenue` in BigQuery. **Finance** defines Revenue as *"Cash settled net of refunds & chargebacks"*, while **VP of Sales** defines Revenue as *"Gross bookings at contract signature"*—and both demand `mart_monthly_revenue` match *their* number before Friday’s board deck! How do you resolve this consulting deadlock?',
        options: [
          'Pick Finance silently without telling Sales and hope Sales doesn’t notice.',
          'Facilitate a crisp **30-minute Joint Alignment Workshop** putting both definitions side-by-side with real example orders, gain agreement to **stop overloading one ambiguous word (`revenue`)**—publishing explicit unambiguous metrics (**`gross_bookings_usd`** vs **`net_recognized_cash_usd`**) side-by-side in the certified Semantic Layer with clear Looker tooltips!',
          'Average the two numbers `(Finance + Sales) / 2` so nobody complains.',
          'Build two secret contradictory tables both named `revenue` in different schemas.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Both Finance and Sales actually need **different legitimate business concepts** (`Bookings` vs `Recognized Net Cash`)! Naming both explicitly in one governed mart/semantic layer eliminates years of boardroom spreadsheet wars without making either department feel overridden.',
          whyOptionsFail: [
            'Quietly ignoring the VP of Sales guarantees an angry escalation during Friday’s board meeting.',
            'Verified: Joint stakeholder alignment + explicit non-overlapping metric naming (`gross_bookings` vs `net_recognized_revenue`) solves the root conflict cleanly.',
            'Averaging two metrics yields a meaningless fiction both VPs will reject.',
            'Secret contradictory `revenue` tables deepen organizational distrust in Data Engineering.',
          ],
          interviewerFollowUp:
            'What **dbt documentation / Semantic Layer governance** step prevents someone from creating a third competing `"revenue"` column 6 months later?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Resisting Unmodernized "Lift-and-Shift" Stored-Procedure Cursor Anti-Patterns',
        scenarioPrompt:
          'During an Oracle-to-BigQuery migration, the client’s Lead DBA insists on translating **150 row-by-row PL/SQL cursor loops** line-for-line into BigQuery Scripting `LOOP` + single-row `UPDATE`/`INSERT` statements *"so we don’t change business logic"*. In BigQuery, a 50,000-iteration `LOOP` takes **9 hours and burns huge slot bills**! How do you persuade the DBA cleanly?',
        options: [
          'Translate all 150 cursor loops verbatim and blame BigQuery when queries take 9 hours.',
          'Respect the DBA’s domain concern (*preserving exact business edge-case parity!*), pick **1 concrete heavy cursor script as a 1-day side-by-side benchmark**, rewrite it in **set-based BigQuery SQL (`MERGE` / Window functions)** showing **9 hours -> 18 seconds (1,800x faster!)** AND prove **100% row-by-row parity using Data Validation Tool (`DVT`)**!',
          'Delete all 150 PL/SQL scripts without asking the DBA and rewrite from memory.',
          'Tell the DBA their career skills are obsolete.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Veteran DBAs resist rewrites because they fear **silent business-logic regressions**, not because they love slow queries! Proving with a real **1-day benchmark + automated DVT bit-for-bit parity check** turns skeptical DBAs into your biggest cloud modernization champions.',
          whyOptionsFail: [
            'Shipping a 9-hour single-row cursor loop in BigQuery makes the entire cloud migration look broken!',
            'Verified: Respect parity concerns + benchmark 1 concrete set-based rewrite + prove bit-for-bit DVT equivalence.',
            'Deleting legacy logic unilaterally invites silent billing/compliance bugs and alienates the owner.',
            'Insulting client engineers kills collaboration completely.',
          ],
          interviewerFollowUp:
            'After proving set-based BigQuery `MERGE` wins 1,800x on that top script, how do you prioritize which of the remaining 149 scripts to refactor vs leave as-is?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Escaping "6-Month Ivory Tower Framework" via Thin-Slice Vertical MVP',
        scenarioPrompt:
          'You join a stalled 4-month client data platform project. The previous team spent 16 weeks building generic Python metadata generators, custom YAML compilers, and 25 Confluence architecture diagrams—yet **zero actual tables or dashboards have reached Production**, and the client sponsor threatens to cancel the contract! What pivot rescues the engagement?',
        options: [
          'Spend 8 more weeks polishing the custom YAML metadata compiler before loading any data.',
          'Stop building abstract boilerplate immediately and align with the sponsor on a **2–3 Week Vertical "Thin-Slice" MVP**: pick the **#1 highest-value business pipeline** (e.g., Daily Margin Dashboard), deliver it **end-to-end (`Raw -> Bronze -> Silver -> Gold -> Looker + Automated Tests`) into Production**, uncover real upstream quirks early, and iterate horizontally from proven working templates!',
          'Dump raw uncleaned CSVs straight into Looker bypassing quality checks.',
          'Blame the client for not writing clearer specs on Day 1.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Consulting projects die in "architecture theater" when teams build frameworks before touching real production data! A thin vertical slice delivers tangible executive ROI within weeks, surfaces messy real-world schema surprises immediately, and lets reusable abstractions emerge organically from real pipelines.',
          whyOptionsFail: [
            '8 more weeks with zero production value virtually guarantees contract cancellation.',
            'Verified: Pivot immediately to a high-ROI thin vertical end-to-end slice to restore trust and uncover real data realities.',
            'Bypassing quality checks puts wrong executive numbers live and erodes trust further.',
            'Blaming clients never fixes stalled delivery.',
          ],
          interviewerFollowUp:
            'During that 3-week Vertical MVP, how do you prevent it from becoming a **"hacky throwaway prototype"** that hurts scalability later?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Setting Pragmatic Data Freshness SLAs vs Impossible "100.0% Real-Time" Demands',
        scenarioPrompt:
          'A client Product Manager writes in the SOW requirements: *"Customer dashboard data must be 100.00% accurate, 100.00% complete, with < 5-second end-to-end latency at all times."* Knowing upstream mobile SDKs queue offline events up to 24 hours and credit-card chargebacks arrive 14 days later, how do you negotiate a realistic SLA?',
        options: [
          'Sign the SOW agreeing to `100% accuracy in <5 seconds` and hope nobody audits it.',
          'Educate gently on the **Physical Reality of Late Data & Distributed Systems**: separate **Serving Availability SLO (`99.9%`)** from **Provisional Fast Path (`< 1 min` showing `~97%` live indicators clearly labeled `"provisional"`)** vs **Reconciled Financial Truth SLA (`T+1 06:00 UTC` after late arrivals/chargebacks settle)**!',
          'Refuse to provide any SLA whatsoever.',
          'Delay the entire dashboard by 14 days so everything waits for chargebacks.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'You cannot bend physics or banking settlement lag: either you wait for late arrivals (sacrifice speed) OR show fast provisional estimates that reconcile cleanly later (**Lambda/Kappa Two-Tier Freshness SLA**)! Defining both explicitly in the SLA aligns Product, Finance, and Engineering cleanly.',
          whyOptionsFail: [
            'Signing mathematically impossible SLAs guarantees contractual breach within Week 1.',
            'Verified: Decouple Provisional Fast SLA vs Reconciled T+1 Settlement SLA + explicit 99.9% availability.',
            'Refusing any SLA leaves downstream consumers without operational expectations.',
            'Making every operational chart wait 14 days destroys daily product visibility.',
          ],
          interviewerFollowUp:
            'How do you **visually communicate "provisional today vs finalized yesterday"** right inside BI/Executive dashboards so finance analysts don’t panic when today’s numbers drift slightly upward overnight?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling "Zero Documentation / Tribal Knowledge" Discovery Ambiguity',
        scenarioPrompt:
          'You land at a healthcare client to migrate 80 undocumented legacy SSIS packages into GCP. The original author left 2 years ago, nobody knows which 15 packages still feed live regulatory reports vs 65 dead ones, and deadline pressure is high. What is your fastest high-signal discovery plan?',
        options: [
          'Spend 3 months reading all 80 SSIS XML files blindly from A to Z before touching GCP.',
          'Use **Empirical Consumption-Driven Triage ("Follow the Downstream Usage")**: pull the **last 90 days of BI/Query Audit Logs + Job Execution History**, interview the 4 key report owners to rank the **active top-impact outputs**, immediately **retire/archive the ~40–50 dead unqueried tables** (confirming via soft-deprecation notice), and focus deep reverse-engineering ONLY on active critical paths!',
          'Migrate all 80 blindly, bugs and all.',
          'Wait 2 weeks hoping someone finds a secret wiki page.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Every legacy warehouse carries 40–60% dead zombie tables! Pulling **90-day BI/database query audit logs** proves empirically what humans actually read—often cutting migration scope in half within 48 hours before writing a single line of new ETL!',
          whyOptionsFail: [
            'Blindly dissecting 50 dead SSIS packages wastes months of client budget.',
            'Verified: Query audit logs + downstream stakeholder triage eliminates dead scope first and targets effort cleanly.',
            'Migrating zombie pipelines wastes ongoing cloud spend and engineering focus forever.',
            'Waiting passively burns sprint timeline.',
          ],
          interviewerFollowUp:
            'Before permanently shutting off an "unqueried" table found in 90-day logs, what **one-year edge case** should you always verify with Finance/Compliance first?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Consulting Handover & Avoiding Permanent Consultant Dependency',
        scenarioPrompt:
          'Month 5 of a 6-month Google Cloud Consulting engagement: your team built a slick Terraform + Composer + Dataflow platform, yet the client’s 4 permanent engineers haven’t written a single PR because *"consultants move faster"*—and they panic when you announce handover! What should you have done from Day 1, and what do you execute immediately in Month 5?',
        options: [
          'Pitch a 2-year extension contract because the client can’t run it alone.',
          '**Shadow -> Co-Build -> Reverse-Shadow** enablement: immediately pair client engineers on every remaining PR/Terraform apply, have **client engineers lead GameDay incident drills & production deploys** while you observe (`Reverse Shadow`), co-author concise operational runbooks, and verify they pass on-call readiness before roll-off!',
          'Drop a 200-page Word document in Google Drive on the final Friday afternoon.',
          'Hide complex Terraform behind secret scripts so nothing breaks.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Google Cloud Consulting’s core mission is **making the client self-sufficient**, not creating dependency! Transitioning deliberately through **I do / You watch -> We pair -> You drive / I coach (Reverse Shadow + GameDays)** builds genuine confidence before consultants depart.',
          whyOptionsFail: [
            'Creating intentional dependency destroys long-term Google Cloud customer trust.',
            'Verified: Reverse-Shadow deploys + hands-on pairing + GameDay drills ensure real client operational readiness.',
            'A 200-page doc dropped on Friday afternoon never gets read and doesn’t build muscle memory.',
            'Hiding magic scripts guarantees catastrophic outages the first time something fails after roll-off.',
          ],
          interviewerFollowUp:
            'What specific exercises make a **1-hour GameDay Chaos Drill** before handover 10x more valuable than a passive slide walkthrough?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Discovering Undeclared PII / Compliance Violation Mid-Project',
        scenarioPrompt:
          'While profiling a client’s `"anonymous clickstream"` GCS bucket during a GenAI RAG prototype, you spot unencrypted **`patient_diagnosis`, `SSN`, and `full_name`** embedded inside a nested JSON `"debug_meta"` field—and the client planned to feed this straight into an unapproved third-party prototype endpoint tomorrow! What do you do immediately?',
        options: [
          'Keep quiet and ship tomorrow’s demo since the client didn’t label it PII.',
          '**Stop the ingestion/demo export immediately**, **preserve evidence safely without copying raw PII locally**, immediately **notify your Client Security/Privacy Lead and Engagement Manager** with exact sample column paths, and propose remediating via **upstream Cloud DLP de-identification + Policy Tags + VPC-SC / approved enterprise endpoints** before any RAG indexing!',
          'Manually edit 10 lines in the JSON file so the demo looks clean without telling anyone.',
          'Post raw sample SSNs in the public client project Slack channel.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'PII/PHI protection is a non-negotiable ethical and legal boundary! Halting downstream exposure *before* unapproved API transmission, escalating promptly through proper security channels (never pasting raw PII into Slack!), and offering concrete **Cloud DLP / VPC-SC remediation** protects the client from a regulatory catastrophe.',
          whyOptionsFail: [
            'Shipping unredacted PHI/SSN to an unapproved endpoint causes an immediate reportable HIPAA/GDPR breach!',
            'Verified: Halt exposure immediately, escalate privately to Security/Engagement Lead, and fix via Cloud DLP/VPC-SC.',
            'Patching 10 sample rows leaves millions of real PII records exposed.',
            'Pasting raw SSNs into Slack spreads the breach across Slack logs permanently!',
          ],
          interviewerFollowUp:
            'If the client PM pressures you: *"Come on, the CEO wants the demo tomorrow—just leave it for 48 hours and fix it next sprint"*, how do you hold the line constructively?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Diagnosing Unclear GenAI Client Ask ("Build Us a ChatGPT Over Everything")',
        scenarioPrompt:
          'A manufacturing client sponsor opens kickoff with: *"Our CEO wants a GenAI Copilot on Vertex AI over all 4 million PDFs, CAD schematics, and SAP tables by next month!"* Every BU has different expectations and zero eval criteria. How do you bring crisp structure in Week 1?',
        options: [
          'Immediately ingest all 4 million uncleaned files into a vector DB blindly.',
          'Run a **Use-Case Prioritization & Value/Feasibility Matrix**: identify the **top 1–2 concrete high-pain user workflows** (e.g., field technician error-code manual lookup vs complex SQL ERP analytics), inspect sample doc quality/ACLs first, define **20–50 Golden Eval questions + target accuracy/latency KPIs**, and scope a 4-week pilot on that clean slice!',
          'Say GenAI is hype and refuse all LLM work.',
          'Spend $100K fine-tuning a foundation model from scratch on Day 2.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Generic *"ChatGPT over everything"* mandates fail from messy permissions (ACLs!), garbage PDFs, and zero definition of success! Scoping to 1–2 sharp persona workflows, inspecting actual source documents/ACLs early, and anchoring on a **Golden Eval Set** turns fuzzy hype into an engineering win.',
          whyOptionsFail: [
            'Ingesting 4M messy PDFs + SAP tables without ACL pre-filtering leaks HR/finance secrets and produces hallucinated garbage.',
            'Verified: Value/Feasibility triage + ACL/doc audit + Golden Eval metrics turns vague GenAI asks into scoped wins.',
            'Dismissing executive priorities misses real business automation opportunities.',
            'Fine-tuning before testing RAG + eval baselines wastes huge budget solving retrieval problems with weights.',
          ],
          interviewerFollowUp:
            'Why is discovering **who is allowed to see what PDF (`ACL / Document Permissions`)** a Day-1 blocker rather than a Week-8 polish item?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Managing Scope Creep Constructively Without Breaking Client Trust',
        scenarioPrompt:
          'Halfway through Sprint 2 of a fixed-scope BigQuery migration, a client stakeholder Slack-DMs you: *"Hey, since you’re already touching `orders`, could you quickly add 6 new Salesforce attribution dashboards by Friday? Shouldn’t take long!"* Saying yes informally risks missing your core Milestone 1 billing cutover! What is the right consulting habit?',
        options: [
          'Say *"Sure!"*, work 16-hour nights secretly, and still risk missing Milestone 1.',
          'Respond warmly and transparently: **log the new ask into the visible backlog**, clarify the **exact trade-off against Milestone 1’s Friday cutover** with the Engagement Lead & Product Owner (*"We can either hit Billing Cutover Friday and tackle Attribution in Sprint 3, or swap scope via a quick Change Request"*), letting stakeholders make an informed priority choice!',
          'Ghost their Slack DM indefinitely.',
          'Promise Friday delivery and quietly cut automated data-quality tests to save time.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Informal "heroic yeses" silently destroy project timelines, test quality, and burn out teams! Framing scope trade-offs transparently (`"Happy to add it—here is how it trades against Friday’s billing cutover or Sprint 3 priority"`) empowers the Product Owner cleanly without friction.',
          whyOptionsFail: [
            'Secret heroics mask true project velocity and still jeopardize Tier-1 milestones.',
            'Verified: Acknowledge warmly, surface backlog/schedule trade-off transparently, and prioritize jointly with PO/EM.',
            'Ghosting stakeholders damages communication trust.',
            'Cutting automated quality tests causes Prod data corruption later.',
          ],
          interviewerFollowUp:
            'Why is cutting **automated tests or CI/CD** to "save 2 days for scope creep" always a net time **loss** in Cloud Consulting?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'De-Escalating Client Panic After Surprising Cloud Cost Spike During Pilot',
        scenarioPrompt:
          'During Week 3 of a pilot, the client CFO emails angrily: *"Our GCP BigQuery bill jumped $4,200 overnight! Your cloud architecture is too expensive!"* Checking `INFORMATION_SCHEMA.JOBS`, you see a **client analyst connected Tableau Live Mode to an unpartitioned 20-TB raw staging table** hitting `SELECT *` on every filter click! How do you handle both the conversation and the fix?',
        options: [
          'Reply-all blaming the analyst publicly in front of the CFO (*"Your analyst broke it!"*).',
          'Take **proactive system ownership without blaming individuals**: 1) immediately pause/cap the runaway BI query & build a **partitioned/clustered pre-aggregated BI mart + BI Engine cache** (slashing Tableau scans by 98% within hours!); 2) add **BigQuery custom user quotas + billing alerts** so it cannot recur; 3) walk the CFO cleanly through root cause, exact `$4,200 -> $40/mo` fix, and permanent guardrails!',
          'Tell the CFO $4,200/day is completely normal for cloud warehouses.',
          'Turn off BigQuery and export everything back to Excel.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Blaming individual client staff publicly creates defensiveness; meanwhile a **system-level engineering mindset** asks *"Why did our platform allow a single Tableau filter click to scan 20 TB?"* Fixing the architecture (curated partitioned BI mart + BI Engine + quota guardrails) AND transparently showing the CFO the exact 99% cost drop rebuilds immense confidence!',
          whyOptionsFail: [
            'Public finger-pointing ruins relationships with the client analysts you collaborate with daily.',
            'Verified: Blameless root-cause clarity + rapid curated BI mart fix + hard quota guardrails turns panic into trust.',
            'Defending runaway Tableau full-table scans destroys cost credibility.',
            'Abandoning the cloud data platform over a missing partition/quota guardrail is completely unnecessary.',
          ],
          interviewerFollowUp:
            'What **BigQuery IAM separation** prevents Tableau / BI service accounts from **ever** querying unpartitioned `raw` tables directly in the future?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Adapting Technical Architecture to Client Team Skill Reality (Conway’s Law)',
        scenarioPrompt:
          'A mid-market client has **3 strong SQL/dbt analysts**, zero Scala/Java engineers, and zero Kubernetes ops staff. A senior architect on your consulting team proposes building every mid-size transformation in **custom Apache Beam Java + self-managed Kafka on GKE** because *"it’s maximally flexible"*. How do you challenge your teammate constructively?',
        options: [
          'Stay silent—never question a more senior architect’s favorite stack.',
          'Review the design privately with your architect using **Total Cost of Ownership & Client Maintainability** as the lens: show that **managed Pub/Sub + BigQuery + dbt/Dataform** handles their 10-TB scale cleanly at **1/5th the operational burden** and matches the client’s **SQL/dbt team skills 100%**—proposing Beam/Java *only* if a specific custom streaming transform genuinely demands it!',
          'Rewrite the whole proposal secretly behind the architect’s back and present a competing deck to the client.',
          'Tell the client they must fire their SQL analysts and hire 6 Java engineers.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'The best architecture is one the **client can successfully run 12 months after you leave**, not the most resume-heavy stack! Challenging internal teammates privately with empathy and client-skill evidence shows true Senior Consulting maturity while presenting one unified front to the customer.',
          whyOptionsFail: [
            'Staying silent ships an unmaintainable Java/K8s monster that crashes once consultants exit.',
            'Verified: Align internal team privately around client maintainability & TCO—choosing SQL/managed services over needless Java/K8s.',
            'Presenting conflicting competing decks directly to the client destroys consulting credibility.',
            'Demanding the client replace their staff for our engineering preference is backwards.',
          ],
          interviewerFollowUp:
            'In Google Cloud specifically, when WOULD you genuinely recommend **Cloud Dataflow (Beam)** over pure **BigQuery SQL / Dataform**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Communicating Bad News / Schedule Slip Early With Recovery Options',
        scenarioPrompt:
          'On Wednesday morning you discover the client’s legacy billing DB uses an **undocumented proprietary binary compression** inside its `invoice_blob` column—meaning Friday’s scheduled milestone will realistically slip by **4–5 business days** unless scoped down. When and how do you inform the Engagement Manager and Client Sponsor?',
        options: [
          'Wait until Friday 4:55 PM to announce the delay, hoping for a miracle.',
          '**Escalate bad news early (Wednesday morning — zero surprises!)** paired immediately with **actionable options**: e.g., Option A: ship 95% of structured billing tables on Friday and deliver `invoice_blob` parsing next Wednesday; Option B: shift full cutover 4 days to test thoroughly—giving clear ETA and owner for the binary decoder!',
          'Drop `invoice_blob` silently from the table without telling anyone.',
          'Work silently past Friday and stop answering status emails.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In consulting, **late surprises destroy trust far more than technical obstacles**! Surfacing an unexpected blocker **immediately** with concrete **Options + Impact + Next Steps** respects downstream teams (QA, BI, Executives) and shows mature ownership.',
          whyOptionsFail: [
            'Announcing a slip at Friday 4:55 PM blindsides downstream teams who cleared weekend cutover windows.',
            'Verified: Communicate blockers immediately with clear options, partial delivery alternatives, and revised ETA.',
            'Silently omitting `invoice_blob` corrupts invoice completeness.',
            'Going dark breaks client trust irreparably.',
          ],
          interviewerFollowUp:
            'Why is it great practice in Week 1 Discovery to **actually inspect raw sample payloads** (`HEAD` rows) of critical source columns like `invoice_blob` rather than trusting schema names alone?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Prioritizing Build vs Buy (Managed GCP Services vs Custom DIY)',
        scenarioPrompt:
          'A client wants to ingest 35 SaaS sources (Salesforce, Zendesk, NetSuite, HubSpot) into BigQuery. A junior engineer proposes spending **10 weeks writing custom Python REST API pagination & OAuth refresh connectors** for all 35 SaaS tools! What consulting principle guides your recommendation?',
        options: [
          'Build all 35 custom SaaS connectors from scratch so you can bill more hours.',
          '**Focus custom engineering strictly on the client’s unique competitive IP**—recommend **managed ELT connectors (BigQuery Data Transfer Service, Fivetran/Airbyte Managed, Datastream)** for commodity SaaS ingestion (`shipping 35 connectors in Days instead of 10 Weeks` with built-in schema drift & OAuth maintenance!), saving custom Dataflow/Python effort for proprietary core business transforms!',
          'Ask analysts to download 35 CSVs manually every morning.',
          'Skip ingesting SaaS data completely.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Reinventing commodity SaaS REST pagination, rate-limit backoff, and Salesforce API version migrations burns precious consulting budget on zero differentiation! Managed ELT connectors deliver 35 sources reliably in days so engineers focus on modeling, ML features, and high-ROI domain logic.',
          whyOptionsFail: [
            'Padding hours building brittle custom connectors for commodity SaaS hurts client ROI and creates permanent maintenance debt.',
            'Verified: Buy/use managed connectors for commodity SaaS EL; invest custom engineering in proprietary business value.',
            '35 daily manual CSV uploads break continuously.',
            'CRM/billing SaaS data is essential for unified customer analytics.',
          ],
          interviewerFollowUp:
            'Wait: name **one real constraint** (e.g., strict VPC/air-gapped security, custom proprietary on-prem protocol, or ultra-high 100GB/hr Kafka volume) where you *would* legitimately build custom Dataflow/Airbyte OSS inside VPC instead of SaaS ELT!',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Navigating Multi-Cloud / Hybrid Politics Pragmatically (AWS/Snowflake Client)',
        scenarioPrompt:
          'You are a Google Cloud Data Engineer advising a large enterprise whose core ERP runs on **AWS** and BI currently queries **Snowflake**, while they are evaluating **BigQuery + Vertex AI** for their new 2-PB multimodal geospatial/GenAI initiative. How should you position GCP without triggering defensive pushback from the AWS/Snowflake platform owners?',
        options: [
          'Insist they rip out every working AWS/Snowflake system immediately before doing any AI work.',
          'Embrace **Pragmatic Hybrid Interoperability**: honor their working transactional AWS/Snowflake investments, showcase **concrete architectural fit** where GCP shines uniquely here (e.g., **BigQuery Omni / Storage Transfer / Iceberg open-table sharing + Vertex AI / Earth Engine geospatial integration**), and prove ROI cleanly via a focused cross-cloud pilot without forcing an unnecessary risky rip-and-replace!',
          'Trash-talk Snowflake in the executive readout.',
          'Refuse to integrate with AWS S3 sources.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Enterprise consulting isn’t tribal warfare—forcing premature rip-and-replace triggers fierce political resistance from teams who spent years building working platforms! Meeting clients where they are using **open Iceberg/Parquet interoperability + targeted high-leverage GCP workloads (Vertex AI / BigQuery / Geospatial)** wins collaborative adoption organically.',
          whyOptionsFail: [
            'Demanding a 2-year all-or-nothing rip-and-replace stalls the new AI initiative indefinitely.',
            'Verified: Respect existing investments, leverage open standards (Iceberg/BigQuery Omni), and win with targeted high-ROI GCP capabilities.',
            'Attacking teams’ existing tools alienates key internal champions.',
            'Refusing S3 integration makes enterprise adoption impossible.',
          ],
          interviewerFollowUp:
            'How does **Apache Iceberg / BigLake Metastore** minimize duplicate data copying & cross-cloud egress fees in multi-cloud analytics?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Running Effective Technical Discovery Interviews With Non-Technical Business Users',
        scenarioPrompt:
          'You interview a Supply-Chain Operations Manager who says: *"The warehouse inventory report is always wrong, I just export to Excel and fix it myself."* If you ask *"What SQL join key or SCD type do you need?"*, they freeze up! What discovery questions uncover the real data engineering bugs in 15 minutes?',
        options: [
          'Share your screen and walk through 400 lines of dbt Jinja SQL.',
          '**Ask concrete workflow & artifact questions ("Show Me Your Excel VLOOKUP!")**: *"Walk me through the last time the report looked wrong—which exact Excel columns do you manually overwrite every morning, where do you look up the true value, and what time do you need to make warehouse restock decisions?"*',
          'Assume they are using Excel wrong and close the ticket.',
          'Send a 50-question technical database survey.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Every messy manual **"Shadow Excel Workbook"** is a treasure map of missing business rules, unmodeled status overrides, and latency mismatches! Watching the business user perform their manual Tuesday Excel cleanup reveals exact filter rules and edge cases 10x faster than database jargon.',
          whyOptionsFail: [
            'Operations managers don’t speak Jinja or SCD terminology.',
            'Verified: Observing the user’s manual Excel fix ("Show me the VLOOKUP") exposes exact missing warehouse logic fast.',
            'Dismissing users guarantees your new warehouse dashboard gets exported right back to Excel.',
            '50-question jargon surveys go unanswered or misunderstood.',
          ],
          interviewerFollowUp:
            'Once you see their Excel VLOOKUP overrides 3 bad warehouse SKUs manually every morning, where does that mapping belong in your modern stack?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling Ambiguous "Make Queries Faster" Request With Systematic Profiling',
        scenarioPrompt:
          'A client tech lead pings: *"BigQuery is sluggish—everything takes minutes and costs too much. Should we buy 2,000 flat-rate slots today?"* Before recommending an expensive commitment, what 30-minute diagnostic check do you run first?',
        options: [
          'Immediately sign a 3-year 2,000-slot reservation contract.',
          'Inspect **`INFORMATION_SCHEMA.JOBS_BY_PROJECT`** for the **top 20 cost/duration offenders**: check whether slowdown comes from **unpartitioned/unclustered full scans, accidental cross-joins, `ORDER BY` bottlenecks, or high-concurrency slot queuing**—fixing obvious $0 SQL/partition anti-patterns *before* sizing steady-state Slot Reservations!',
          'Tell them to upgrade their office Wi-Fi.',
          'Guess 500 slots blindly.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Buying 2,000 slots to power bad unpartitioned cross-joins just locks in waste! 30 minutes inside `INFORMATION_SCHEMA.JOBS` frequently reveals that **top 5 poorly partitioned dbt/BI queries account for 75% of all bytes scanned**—fixing partitioning/clustering cuts baseline load cleanly before making any Reservation commitment.',
          whyOptionsFail: [
            'Committing multi-year reservations before eliminating wasteful scans locks in inflated baseline spend.',
            'Verified: Profile `INFORMATION_SCHEMA.JOBS` top offenders and optimize partitions/clustering/SQL first, then right-size Reservations.',
            'BigQuery execution duration lives on Google cloud clusters, not office Wi-Fi.',
            'Blindly guessing slots risks either overpaying or severe queuing.',
          ],
          interviewerFollowUp:
            'In `INFORMATION_SCHEMA.JOBS`, which specific metric tells you immediately whether a slow query suffered from **slot starvation queuing** vs **heavy shuffle/skew (`stage_slot_ms`)**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Balancing Technical Perfection vs Pragmatic Cutover Under Hard Regulatory Deadline',
        scenarioPrompt:
          'A financial client faces a hard **June 30 regulatory shutoff** of their legacy mainframe data warehouse (`$120K/mo` penalty if missed!). With 3 weeks left, your team debates spending 2 weeks refactoring naming conventions (`camelCase -> snake_case`) across 90 already-validated non-critical internal staging models vs focusing strictly on **end-to-end compliance reconciliation & cutover rehearsal**! What is the senior consulting call?',
        options: [
          'Delay past June 30 and incur the $120K/mo penalty so internal staging names are aesthetically pretty.',
          'Apply **ruthless Milestone Triage**: freeze non-functional cosmetic refactors on validated staging layers, focus 100% of remaining sprint capacity on **automated DVT regulatory reconciliation, dry-run cutover rehearsal, rollback runbooks, and public mart contracts** to hit June 30 safely—logging internal cosmetic cleanup as a tracked post-cutover tech-debt sprint!',
          'Skip DVT regulatory reconciliation and rename columns instead.',
          'Turn off backups to run faster.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Senior engineers distinguish **essential correctness/contract invariants** (regulatory reconciliation, public mart schemas, tested rollback runbooks) from **cosmetic internal refactors** that risk introducing regressions days before a hard deadline! Protect the cutover date cleanly and track minor non-breaking tech debt explicitly.',
          whyOptionsFail: [
            'Incurring $120K/month regulatory penalties over internal staging `camelCase` naming is terrible business judgment.',
            'Verified: Freeze risky cosmetic staging refactors; double down on regulatory reconciliation, rehearsal, and rollback safety for June 30.',
            'Skipping regulatory reconciliation invites severe audit failures.',
            'Turning off backups before a major cutover removes your safety net.',
          ],
          interviewerFollowUp:
            'Why is it STILL worth getting **`mart_` / public-facing column names right BEFORE June 30** even while deferring internal `stg_` renames?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Proactively Uncovering Hidden Downstream Consumers Before Decommissioning Legacy DBs',
        scenarioPrompt:
          'You finished migrating all documented SQL reports from legacy Postgres to BigQuery, and the client wants to **shut off Postgres permanently tomorrow**. How do you run a zero-regret **"Scream Test" decommission safely** without risking an undetected Monday morning outage?',
        options: [
          'Run `terraform destroy` on the Postgres disk permanently tomorrow with zero backups.',
          '**Soft Decommission in Phases**: 1) inspect active Postgres `pg_stat_activity` / connection IPs for 14 days to catch undocumented shadow scripts; 2) take a **final immutable snapshot**, then **revoke write/read access (or pause/stop the instance)** for 7–14 days FIRST—and only permanently delete storage after a clean zero-scream window (including month-end close)!',
          'Email everyone *"Deleting tomorrow, reply if bad"* and delete disks an hour later.',
          'Keep paying for full live Postgres forever just in case.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Countless "undocumented" monthly Excel macros, cron scripts, or vendor integrations surface ONLY at month-end! Watching `pg_stat_activity` + revoking logins/stopping compute *while keeping a reversible snapshot* for a month-end cycle turns surprise discoveries into a 5-minute unpause instead of a career-ending data loss!',
          whyOptionsFail: [
            'Permanently destroying disks immediately leaves zero recovery path for undocumented cron consumers.',
            'Verified: Audit connections -> snapshot -> reversible access-revoke/compute-stop across month-end before permanent disk deletion.',
            'One-hour email warnings miss folks on PTO and monthly batch jobs.',
            'Running idle legacy databases indefinitely wastes massive budget.',
          ],
          interviewerFollowUp:
            'Why is including **at least one Month-End Close cycle** inside your decommission validation window especially vital for Finance datasets?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Defining Clear Consulting Success Criteria (Outcome Metrics vs Activity Metrics)',
        scenarioPrompt:
          'Writing the executive closeout report for a 12-week Cloud Data Platform engagement, which framing best demonstrates Google Cloud Consulting impact to a VP/CTO?',
        options: [
          '*"We wrote 14,500 lines of Python, held 62 standups, and closed 110 Jira tickets."*',
          '*"Reduced nightly revenue pipeline runtime from **6.5 hours to 18 minutes** (hitting 7 AM SLA 100% of quarter), cut warehouse scan spend by **64% ($18K/mo saved)** via partitioned dbt models, passed automated **DVT parity checks across 40M rows**, and upskilled **5 client engineers** who independently shipped the last 3 production releases."*',
          '*"We used Apache Beam, Terraform, Airflow, Vertex AI, and Kubernetes."*',
          '*"Everything works great now, let us know if anything breaks."*',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Executives buy **measurable business outcomes** (SLA reliability, cost savings, validated correctness, and self-sufficient client teams)—never lines of code, ticket counts, or buzzword bingo!',
          whyOptionsFail: [
            'Lines of code and Jira ticket counts measure busyness, not business impact.',
            'Verified: Frame impact with concrete SLA, cost-savings, correctness, and client-enablement metrics.',
            'Listing tool logos proves nothing about reliability, ROI, or team readiness.',
            'Vague hand-waving gives leadership zero confidence or measurable ROI.',
          ],
          interviewerFollowUp:
            'Notice the 4th pillar in that summary (*"5 client engineers independently shipped the last 3 releases"*): why do Google Cloud Consulting leaders care just as much about that metric as the 64% cost drop?',
        },
      },
    ],
  }),
];
