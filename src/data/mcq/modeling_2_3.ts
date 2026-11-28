import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const MODELING_SETS_2_3: McqSet[] = [
  buildMcqSet({
    id: 'mcq-modeling-02',
    setNumber: 37,
    trackId: 'modeling',
    trackSetIndex: 2,
    title: 'SCD Type 2 History Tracking, Late-Arriving Dimensions & Bi-Temporal Modeling',
    focusSummary: 'SCD Types 1/2/3/6, non-overlapping half-open intervals, hash-diff change detection (`NULL` pitfalls!), inferred stub dimensions for late-arriving dims, bi-temporal transaction vs valid time, and atomic MERGE patterns.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Breaks down Slowly Changing Dimensions (SCD), late-arriving entity stubs, and bi-temporal audit modeling used across enterprise warehouses.',
        explanation:
          'Business attributes shift over time: a customer moves cities, a rep switches territories, or a product changes price tier. **SCD Type 1** overwrites in place (current view only), **SCD Type 2** appends immutable `[valid_from, valid_to)` version rows for historical accuracy, and **Bi-Temporal Modeling** tracks BOTH *when reality was true (`valid_time`)* AND *when the warehouse learned it (`system_time`)*—crucial for regulatory finance and healthcare.',
        keyTerms: [
          {
            term: 'SCD Type 2 (`valid_from`, `valid_to`, `is_current`)',
            definition: 'Preserves full change history by expiring the active row (`valid_to = change_ts, is_current = FALSE`) and inserting a new current row (`valid_from = change_ts, valid_to = 9999-12-31, is_current = TRUE`).',
          },
          {
            term: 'Half-Open Interval `[valid_from, valid_to)`',
            definition: 'Using `>= valid_from AND < valid_to` instead of `BETWEEN`—eliminating 1-second boundary gaps or double-matches at exact transition timestamps!',
          },
          {
            term: 'Inferred Member (Late-Arriving Dimension Stub)',
            definition: 'Inserting a placeholder `-inferred` dimension row (`region = "Unknown", is_inferred = TRUE`) when a Fact arrives BEFORE its Dimension row, then enriching it in-place (SCD1!) when the real Dimension arrives next day.',
          },
          {
            term: 'Bi-Temporal Table (`valid_time` + `tx_time`)',
            definition: 'Two orthogonal timelines: **Valid Time** (business truth effective date) + **Transaction/System Time** (when rows entered the warehouse), enabling *"What did we think Q1 looked like when audited on April 1?"*.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows the classic SCD2 hash-diff NULL collision bug and how half-open intervals + `TO_JSON_STRING` / `CONCAT_WS` fix it.',
        title: 'Fixing Missing SCD2 Updates & Overlapping Timelines in `dim_customer`',
        input: 'Customer `#55` changes `phone` from `"555-0100"` to `NULL` and `city` from `NULL` to `"BLR"`. Naive hash uses `MD5(CONCAT(phone, city))`.',
        transformation:
          'In standard SQL, `CONCAT("a", NULL)` returns `NULL` (or `CONCAT_WS` skips nulls so `("a", NULL)` and `(NULL, "a")` produce the **exact same hash `"a"`**!)—silently dropping the SCD2 update! Using **`SHA256(TO_JSON_STRING(STRUCT(phone, city)))`** (or `ARRAY_TO_STRING` with explicit `<NULL>` sentinel + delimiters) differentiates `("a", NULL)` vs `(NULL, "a")` cleanly!',
        output: '100% accurate SCD2 change detection even when fields flip to/from `NULL` or shift across columns.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives crisp SQL/dbt engineering rules for reliable SCD2 and late-arriving dimension pipelines.',
        steps: [
          {
            stepTitle: 'Step 1: Always Use Half-Open Intervals `[valid_from, valid_to)` With `>=` and `<`',
            detail: 'Never use `valid_to = change_ts - 1 second` with `BETWEEN`: sub-second timestamps (`2026-03-01 00:00:00.500`) fall into the 1-second gap (`missing join`) or match two rows if rounded!',
          },
          {
            stepTitle: 'Step 2: Use `TO_JSON_STRING` / Explicit Length-Delimited Sentinels in Change-Detection Hashes',
            detail: 'Exclude `updated_at` / `ingested_at` metadata timestamps from your `row_hash`—otherwise every unchanged daily snapshot looks "changed" and bloats `dim_customer` 365x!',
          },
          {
            stepTitle: 'Step 3: Perform Single-Statement Atomic `MERGE` (Not `UPDATE` Then `INSERT` Outside Transaction)',
            detail: 'In Snowflake/BigQuery/Delta, expand staged changes into 2 actions (`MERGE_KEY = natural_key` to expire old row + `MERGE_KEY = NULL` to insert new row) inside ONE atomic `MERGE` so readers never see 0 current rows mid-load!',
          },
          {
            stepTitle: 'Step 4: Handle Late-Arriving Dimensions With Inferred Stubs (Updated SCD1 on Arrival)',
            detail: 'Insert an inferred stub row (`customer_sk`, `is_inferred = TRUE`) so the fact row keeps a valid FK (`0` dropped revenue!), then overwrite those placeholder attributes **in-place** when the delayed CRM record lands so the fact’s `customer_sk` stays valid automatically!',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Sharpens your ability to catch subtle SCD2 edge cases (`NULL` hashes, duplicate same-day changes, `BETWEEN` gaps, Type 6 hybrids).',
        clarifyingChecks: [
          'Do downstream analysts want **as-was historical truth** (SCD2), **always-current hierarchy** (SCD1), or **both simultaneously** (SCD Type 6)?',
          'Can a source entity mutate **multiple times inside one batch** (needs deduplication OR full intraday CDC history)?',
          'Can facts arrive before their dimension record (requires Late-Arriving Inferred Dimension stub handling)?',
        ],
        baselineToOptimal:
          'Baseline runs `UPDATE ...; INSERT ...` non-atomically, hashes with raw `CONCAT(col1, col2)`, uses `BETWEEN`, and drops late facts into `-1` forever. Optimal uses single atomic `MERGE` (or `dbt snapshot`), `TO_JSON_STRING` structural hashing, `[valid_from, valid_to)` half-open ranges, and inferred stubs.',
        commonTraps: [
          'Including `source_ingested_at` inside the SCD2 change-detection hash -> inserts 365 redundant versions per customer per year even when nothing changed!',
          'Using `MD5(CONCAT(col_a, col_b))` -> `("ab", "c")` collides identically with `("a", "bc")` AND `NULL` breaks `CONCAT`!',
          'Updating `fact_sales` with `UPDATE` later for a late-arriving dimension instead of overwriting the **inferred dimension row in-place (`SCD1`)**—updating billion-row fact tables is slow and breaks partition immutability!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'SCD Type 2 Change-Detection Hash Collisions & `NULL` Trap',
        scenarioPrompt:
          'Your SCD2 pipeline uses `MD5(CONCAT(COALESCE(city, \'\'), COALESCE(state, \'\')))` to detect changes. Customer A updates `(city="AB", state="")` -> `(city="A", state="B")`, and Customer B updates `(city="NY", state=NULL)` -> `(city=NULL, state="NY")`. Neither customer gets an SCD2 update! Why?',
        options: [
          '`MD5` ignores uppercase letters.',
          'Without delimiters and explicit `NULL` sentinels, `("AB", "")` and `("A", "B")` both concatenate to `"AB"`, and `COALESCE(NULL, "")` makes `("NY", NULL)` identical to `(NULL, "NY")`! Use **`SHA256(TO_JSON_STRING(STRUCT(city, state)))`** to encode structure, delimiters, and `NULL`s unambiguously!',
          'SCD2 hashes should include `CURRENT_TIMESTAMP()`.',
          '`MD5` cannot hash strings shorter than 5 bytes.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Raw string concatenation collides whenever column boundaries shift (`"AB"+"C" == "A"+"BC"`) or `COALESCE(..., "")` equates empty strings with `NULL`! Serializing a structured JSON/struct (`TO_JSON_STRING(STRUCT(...))`) preserves field boundaries, empty strings vs `null`, and types cleanly.',
          whyOptionsFail: [
            '`MD5` is case-sensitive.',
            'Verified: structural `TO_JSON_STRING` (or explicit escaped delimiters + `<NULL>` tokens) eliminates hash collisions.',
            'Including `CURRENT_TIMESTAMP()` marks EVERY unchanged row as modified on every run!',
            '`MD5` hashes arbitrary length strings.',
          ],
          interviewerFollowUp:
            'Why is excluding volatile metadata columns (`last_synced_at`, `batch_id`) from that `STRUCT(...)` hash equally critical?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Late-Arriving Dimension (`Inferred Member`) Stub Pattern',
        scenarioPrompt:
          'At 01:00 UTC, an order payment streams in for `customer_id = 8892` before the daily CRM `dim_customer` batch runs at 04:00 UTC! How do you load `fact_orders` at 01:00 UTC with zero lost rows AND zero costly billion-row `fact_orders` updates at 04:00 UTC?',
        options: [
          'Drop `customer_id = 8892` from `fact_orders` forever.',
          'Insert an **Inferred Dimension Stub** into `dim_customer` (`customer_sk = hash(8892)`, `customer_id = 8892`, `name = "Unknown"`, `is_inferred = TRUE`, `valid_from = 1900-01-01`), link `fact_orders` to that `customer_sk`, and at 04:00 UTC **overwrite (`SCD1`!) that stub row’s placeholder attributes in-place** so `fact_orders` already points to the valid SK!',
          'Update all 5 billion rows of `fact_orders` at 04:00 UTC.',
          'Map every new customer permanently to `customer_sk = -1`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Because the `customer_sk` surrogate key is already assigned on the stub row at 01:00 UTC, updating the stub’s `"Unknown"` attributes in place when the CRM batch arrives at 04:00 UTC enriches `fact_orders` retroactively with **zero DML touches on `fact_orders`**!',
          whyOptionsFail: [
            'Loses real revenue.',
            'Verified: Inferred Dimension Stub (`is_inferred = TRUE`) avoids touching massive Fact tables when delayed dimensions arrive.',
            'Scanning/updating multi-TB fact tables daily wastes huge compute.',
            'Permanently mapping `8892 -> -1` means even *after* CRM loads at 04:00, yesterday’s orders stay stuck under `"Unknown"` forever!',
          ],
          interviewerFollowUp:
            'Notice carefully: when the CRM record for `8892` arrives at 04:00 UTC with real attributes, why MUST that first backfill update overwrite the stub **in-place (Type 1)** rather than expiring the stub (`is_inferred=TRUE`) and creating a brand-new `customer_sk` v2?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Half-Open `[valid_from, valid_to)` vs `BETWEEN` Boundary Bugs',
        scenarioPrompt:
          'An SCD2 table stores `valid_to = valid_from_next - INTERVAL 1 SECOND` and queries use `WHERE tx_ts BETWEEN valid_from AND valid_to`. During high-volume CDC, two bugs appear: (1) a sale at `14:00:00.450` falls in the 1-second gap after `14:00:00.000` (`0` rows matched!), AND (2) two rapid edits at `14:00:00` match `BETWEEN` twice (`2x` row duplication!). What eliminates both?',
        options: [
          'Store **strict contiguous half-open intervals (`valid_to = next_valid_from`, open-ended active row = `\'9999-12-31\'`)** and ALWAYS join with **`tx_ts >= valid_from AND tx_ts < valid_to`**!',
          'Subtract `1 millisecond` instead of `1 second`.',
          'Add `LIMIT 1` inside every join.',
          'Use `LEFT OUTER JOIN` without dates.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Half-open intervals `[t0, t1)`, `[t1, t2)`, `[t2, 9999-12-31)` partition the timeline **100% seamlessly** with zero gaps and zero overlaps: any timestamp `t1` satisfies `< t1` (False for old row) and `>= t1` (True for new row), matching **exactly 1 row** at every microsecond!',
          whyOptionsFail: [
            'Verified: contiguous half-open `[valid_from, valid_to)` + `>= AND <` is the universal temporal join invariant.',
            'Microsecond/nanosecond timestamps STILL fall inside a 1ms gap!',
            'Nondeterministic and slows queries.',
            'Cartesian explosion across all versions.',
          ],
          interviewerFollowUp:
            'What if two updates on the exact same `customer_id` carry the **exact same millisecond `valid_from`** inside one noisy CDC log (`zero-duration interval`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'SCD Type 1 vs Type 2 vs Type 3 vs Type 6 (Hybrid)',
        scenarioPrompt:
          'Sales managers ask TWO contradictory questions about `dim_rep (rep_id, territory)`: (A) *"Attribute 2025 Q1 deals to the territory the rep belonged to back in Q1 (As-Was)"*, AND (B) *"Group all historical deals under each rep’s CURRENT 2026 territory (As-Is)"*. Which Kimball SCD pattern serves BOTH requirements from ONE `dim_rep` table?',
        options: [
          'Pure SCD Type 1.',
          'Pure SCD Type 2.',
          '**SCD Type 6 (`1 + 2 + 3` Hybrid)**: keep full SCD2 versioned rows (`historical_territory`, `valid_from`, `valid_to`, `is_current`) **PLUS** overwrite a `current_territory` column across ALL historical rows of that `rep_id` using SCD1 (`Type 1 + Type 2 + Type 3` side-by-side)!',
          'SCD Type 0 (static never-update).',
        ],
        correctIndex: 2,
        debrief: {
          whyCorrectWorks:
            'SCD Type 6 (`1 + 2 + 3`) puts **`historical_territory`** (frozen per `[valid_from, valid_to)` version -> As-Was!) right next to **`current_territory`** (updated SCD1 across every version of that `rep_id` -> As-Is!), empowering analysts to toggle As-Was vs As-Is in 1 click without complex self-joins!',
          whyOptionsFail: [
            'Pure Type 1 destroys 2025 Q1 historical territory.',
            'Pure Type 2 makes "As-Is across all history" require joining `dim_rep` back to `is_current = TRUE` on every query.',
            'Verified: SCD Type 6 supports both As-Was and As-Is reporting cleanly in one table.',
            'Type 0 ignores territory changes altogether.',
          ],
          interviewerFollowUp:
            'What is the operational write cost trade-off of maintaining `current_territory` across 20 old versions of a `dim_customer` row inside a massive SCD Type 6 table?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Single-Statement Atomic SCD2 `MERGE` (Double-Row Trick)',
        scenarioPrompt:
          'In BigQuery/Snowflake, updating `dim_customers` via two separate statements (`UPDATE old SET is_current=FALSE` followed by `INSERT new`) leaves a dirty window mid-run (or breaks if the `INSERT` fails after `UPDATE`!). How do you perform SCD2 **atomically inside ONE single SQL `MERGE`** statement?',
        codeSnippet: `WITH staged AS (\n  -- emit 1 row with merge_key = id (to expire active match)\n  -- PLUS 1 row with merge_key = NULL (forces WHEN NOT MATCHED insert!)\n  SELECT id AS merge_key, * FROM changed_rows\n  UNION ALL\n  SELECT NULL AS merge_key, * FROM changed_rows\n)\nMERGE INTO dim_customers tgt USING staged src\nON tgt.id = src.merge_key AND tgt.is_current = TRUE ...`,
        codeLanguage: 'sql',
        options: [
          '`MERGE` cannot both expire an old row AND insert a new row for the same `id` unless the staged changes are **unioned twice**: once with `merge_key = id` (hitting `WHEN MATCHED` to expire the old `is_current=TRUE` row) and once with `merge_key = NULL` (intentionally failing the `ON` match so `WHEN NOT MATCHED` inserts the new active version atomically)!',
          '`MERGE` updates and inserts two rows from 1 source row automatically.',
          '`SELECT NULL AS merge_key` deletes the entire dimension table.',
          'You must disable ACID transactions.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Standard SQL `MERGE` can execute ONLY ONE branch (`MATCHED` *or* `NOT MATCHED`) per source row! The classic **Double-Row `NULL merge_key` `MERGE`** emits `(merge_key=id)` to close the old row via `WHEN MATCHED` AND `(merge_key=NULL)` to insert the new row via `WHEN NOT MATCHED`—achieving full atomic all-or-nothing SCD2 inside a single `MERGE`!',
          whyOptionsFail: [
            'Verified: the Double-Row `merge_key / NULL` `MERGE` is the textbook atomic SCD2 SQL pattern (what dbt `snapshot` uses under the hood!).',
            'SQL `MERGE` can never fire both `MATCHED` and `NOT MATCHED` for a single source row.',
            '`tgt.id = NULL` evaluates to `UNKNOWN`, routing safely to `WHEN NOT MATCHED` for insert.',
            'Atomic `MERGE` specifically *preserves* ACID snapshot isolation.',
          ],
          interviewerFollowUp:
            'Look closely at `staged`: what happens if a brand-new `id = 999` (never seen before in `dim_customers`) gets emitted TWICE (`merge_key = 999` AND `merge_key = NULL`) if you don’t filter the `merge_key = NULL` branch to **ONLY rows that actually matched an existing `tgt.id`**?!',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Bi-Temporal Modeling (`Valid Time` vs `System/Transaction Time`)',
        scenarioPrompt:
          'An insurance policy rate was entered wrong on Jan 1 (`$100/mo`), and on March 10 an underwriter fixes it retroactively effective Jan 1 (`$150/mo`). Auditors ask: *"What did we believe the Jan 1 rate was when we closed Q4 books on Feb 1?"* Why does standard SCD Type 2 fail this question, requiring **Bi-Temporal Modeling**?',
        options: [
          'Standard SCD2 only tracks ONE timeline (`valid_from..valid_to`)—retroactively correcting Jan 1 overwrites history so you forget what the warehouse believed on Feb 1! **Bi-Temporal tables** track BOTH **`valid_from/valid_to`** (business effective dates) AND **`recorded_from/recorded_to`** (immutable warehouse assertion dates)!',
          'Standard SCD2 forbids `UPDATE`s.',
          'Bi-temporal just means storing UTC and local timezone.',
          'You only need `CREATED_AT` column.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'When retroactive corrections rewrite past effective periods (`valid_time`), 1D SCD2 loses audit memory of *"what was known on Feb 1"*. Adding a second immutable **`system_time` (`recorded_from, recorded_to`)** preserves both business reality and exact historical knowledge snapshots for regulatory audits.',
          whyOptionsFail: [
            'Verified: Bi-Temporal (`Valid Time` + `System/Recorded Time`) answers both *"what was true"* and *"what did we know at audit date T"*.',
            'SCD2 updates `valid_to`/`is_current` routinely.',
            'Timezones are formatting, not bi-temporality.',
            'Single `created_at` lacks `recorded_to` expiration of superseded assertions.',
          ],
          interviewerFollowUp:
            'In SQL, what `WHERE` filter queries a Bi-Temporal table for **"As of audit snapshot Feb 1, what was the effective policy rate on Jan 15"**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'SCD2 Snapshot `updated_at` Strategy vs `check_cols` Strategy (`dbt snapshot`)',
        scenarioPrompt:
          'A team configures a `dbt snapshot` using `strategy=\'timestamp\', updated_at=\'synced_at\'`. Upstream reloads the table cleanly every Sunday refreshing `synced_at = NOW()` on all 20M rows even though customer attributes didn’t change—causing `dim_customers` to balloon by 20M duplicate versions every Sunday! What fixes this?',
        options: [
          'Use **`strategy=\'check\', check_cols=[...business attributes...]`** (comparing structural column values / row-hash, excluding technical ingestion timestamps!)—or ensure `updated_at` reflects true business source mutation time!',
          'Add `LIMIT 1000` to the snapshot.',
          'Run `TRUNCATE` before `dbt snapshot`.',
          'Change `invalidate_hard_deletes` to `false`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            '`strategy=\'timestamp\'` trusts `updated_at` blindly—if an ETL tool stamps `synced_at` on full reloads, every unchanged row spawns a useless identical SCD2 version! Switching to `check` strategy over business columns (or `check_cols=\'all\'` excluding load timestamps) creates new SCD2 rows ONLY when actual attributes change.',
          whyOptionsFail: [
            'Verified: never point SCD2 `timestamp` strategy at ETL ingestion timestamps; verify actual business `updated_at` or use `check` hashing.',
            'Drops real updates.',
            'Wipes all SCD2 history!',
            'Controls delete handling, not no-op reloads.',
          ],
          interviewerFollowUp:
            'Wait: in `dbt snapshot`, what does setting **`invalidate_hard_deletes = True`** do when a `customer_id` disappears completely from the source snapshot table?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'SCD2 Intraday Multi-Change History Loss in Daily Snapshots vs CDC Streams',
        scenarioPrompt:
          'A user upgrades `Free -> Pro` at `10:00 AM`, then downgrades `Pro -> Free` at `03:00 PM` the same day. Your nightly batch SCD2 job snapshots the CRM table at `11:59 PM`, seeing `"Free"` yesterday and `"Free"` today—completely missing the 5-hour `"Pro"` stint! How do you capture intraday state transitions?',
        options: [
          'Run the batch snapshot once per week.',
          'Feed SCD2 from a **log-based CDC stream (Debezium / WAL)** or transactional audit-log table rather than midnight end-of-day snapshots—preserving every intermediate state change with exact millisecond `[valid_from, valid_to)` intervals!',
          'Use SCD Type 1 instead.',
          'Increase `COALESCE` padding.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Periodic polling snapshots are blind to "round-trip" mutations happening between polls (`Free -> Pro -> Free`). Only **WAL CDC / Domain Event Streams** capture every intermediate transition deterministically—and feeding CDC into SCD2 (`SEQUENCE BY lsn`) preserves full intraday fidelity!',
          whyOptionsFail: [
            'Weekly polling misses 7 days of round-trips!',
            'Verified: WAL CDC / event logs -> SCD2 captures every intraday state transition without polling blind spots.',
            'SCD1 loses all history.',
            'Unrelated.',
          ],
          interviewerFollowUp:
            'When building SCD2 directly from a **multi-change CDC batch** (where 3 changes for `user_id=42` arrive in one batch!), why does `QUALIFY ROW_NUMBER() = 1` drop the intraday transitions—and how does **`LEAD(event_ts) OVER (PARTITION BY user_id ORDER BY lsn)`** build all 3 `[valid_from, valid_to)` intervals in one SQL pass?!',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling Hard `DELETE`s in SCD Type 2 (`is_deleted` Flag + Closing Interval)',
        scenarioPrompt:
          'An upstream product SKU gets hard-deleted in Postgres (`Debezium op = "d"`). In `dim_product` (SCD Type 2), should you run `DELETE FROM dim_product WHERE product_id = 55`?',
        options: [
          'Yes—mirror the hard delete by wiping all historical rows of `product_id = 55`.',
          'No (except GDPR PII erasure!)—deleting historical `dim_product` rows breaks foreign keys on `5` years of `fact_sales`! Instead, **close out the active SCD2 row** (`valid_to = delete_ts, is_current = FALSE, is_deleted = TRUE`) so past sales remain joinable while current-active queries filter `WHERE is_current = TRUE AND NOT is_deleted`!',
          'Insert `NULL` for `product_sk` inside `fact_sales`.',
          'Ignore deletes so the discontinued SKU looks active forever.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Hard-deleting a dimension row creates **orphan FKs** in `fact_sales` and corrupts historical sales reports! Expiring the SCD2 row (`is_current = FALSE`, `is_deleted = TRUE`) keeps historical joins 100% intact while cleanly removing discontinued entities from active current views (note: GDPR PII erasure is handled via nulling/tokenizing PII columns rather than breaking fact FKs!).',
          whyOptionsFail: [
            'Orphans millions of historical sales rows and drops revenue on `INNER JOIN`!',
            'Verified: close out deleted entities via `is_current=FALSE, is_deleted=TRUE` (and scrub PII columns in-place for GDPR without breaking FKs).',
            'Never mutate immutable billion-row historical facts.',
            'Leaves discontinued items appearing falsely active today.',
          ],
          interviewerFollowUp:
            'Good segue: under **GDPR "Right to Erasure"**, if a customer demands personal data deletion yet Finance must keep historical order revenue totals intact, how do you satisfy BOTH (`crypto-shredding` / `nulling PII attributes in-place on dim_customer` while keeping anonymous `customer_sk` on `fact_orders`)?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'SCD Type 3 (`previous_value`, `current_value`) Limited Memory Use Case',
        scenarioPrompt:
          'When is **SCD Type 3** (storing `current_region` + `prior_region` + `effective_date` on 1 single row per entity) preferred over full SCD Type 2?',
        options: [
          'When you need full 10-year version history across 50 columns.',
          'When business only cares about comparing **current state vs exactly 1 immediate prior baseline** (e.g., before/after an annual sales-territory realignment) without multiplying dimension row count!',
          'For every streaming IoT event.',
          'When historical values never need keeping.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'SCD Type 3 keeps `1 row per natural key` and tracks only `current + previous` (1-step history) for a single planned reorganization—never scalable for arbitrary multi-change attribute history (where SCD2 wins).',
          whyOptionsFail: [
            'SCD Type 3 drops anything older than 1 prior change; SCD Type 2 handles full history.',
            'Verified: SCD Type 3 is niche for single-step "current vs prior realignment" comparisons.',
            'Streaming needs facts or SCD2.',
            'That’s SCD Type 1.',
          ],
          interviewerFollowUp:
            'Why does SCD Type 3 break cleanly if a rep switches territories **4 times in 1 year**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'SCD2 Dimension Explosion From High-Frequency Changing Columns (`last_login_at`)',
        scenarioPrompt:
          'An engineer builds SCD Type 2 on `dim_users (user_id, email, tier, country, last_login_ts, login_count)` tracking ALL columns. Within 3 months, `dim_users` (only 5M real users!) grows to **450 million rows** and `MERGE` slows to 2 hours! What column mistake caused this?',
        options: [
          'Including **constantly mutating activity counters/timestamps (`last_login_ts`, `login_count`)** inside SCD2 tracked columns spawns a brand-new dimension row every single time a user logs in! Exclude high-frequency operational metrics (keep them in a Fact/Profile table or update them SCD1 in-place without triggering new SCD2 versions)!',
          'SCD2 cannot scale past 100k users.',
          'Should have used `SELECT *`.',
          '`email` changes every minute.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Putting behavioral counters (`login_count`, `lifetime_spend`, `last_seen_ts`) inside SCD Type 2 change detection turns a *Slowly* Changing Dimension into a *Rapidly* Changing Event Log! Keep SCD2 strictly for true structural attributes (`tier`, `country`, `segment`), and update fast activity fields via SCD1 in-place or separate Facts.',
          whyOptionsFail: [
            'Verified: exclude transactional counters and `last_login_ts` from SCD2 version-splitting triggers.',
            'SCD2 scales to hundreds of millions cleanly when only slow attributes split versions.',
            'Unrelated.',
            'Email rarely changes; `last_login_ts` changes daily.',
          ],
          interviewerFollowUp:
            'How do you decide cleanly whether an attribute (`city`, `marketing_opt_in`, `lifetime_orders`) belongs in **SCD2**, **SCD1**, or a **Periodic Snapshot Fact**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'SCD2 Idempotent Re-Run / Backfill Protection (`valid_from` Determinism)',
        scenarioPrompt:
          'Your daily Airflow SCD2 job crashes halfway or runs twice for `ds = "2026-03-10"`. If the pipeline sets `valid_from = CURRENT_TIMESTAMP()` instead of deterministic `source_updated_at` / `logical_execution_ts`, what happens on rerun?',
        options: [
          'Every rerun mints a slightly different `valid_from` timestamp (`10:01:02` vs `10:05:44`), breaking deterministic surrogate keys (`HASH(id, valid_from)`), failing idempotency, and leaving overlapping or drifted versions! Always anchor SCD2 `valid_from` deterministically to **`source_event_ts` or Airflow’s `{{ data_interval_end }}`**!',
          '`CURRENT_TIMESTAMP()` is always identical across retries.',
          'BigQuery locks `CURRENT_TIMESTAMP()` per day automatically.',
          'Idempotency doesn’t matter for dimensions.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Non-deterministic wall-clock timestamps (`CURRENT_TIMESTAMP()`) break deterministic surrogate keys and make Airflow retries/backfills non-idempotent! Anchoring `valid_from` to `source_updated_at` (or deterministic DAG `data_interval_end`) ensures re-running `2026-03-10` produces identical keys and intervals.',
          whyOptionsFail: [
            'Verified: deterministic `valid_from` (`source_ts` or `data_interval_end`) makes SCD2 retries & backfills reproducible.',
            'Changes every millisecond!',
            'False.',
            'Duplicate `customer_sk`s corrupt every downstream fact join!',
          ],
          interviewerFollowUp:
            'What if you must **re-run/backfill 30 past days** on an SCD2 dimension after fixing an upstream bug—why can’t an incremental `MERGE` table alone reconstruct middle history without replaying raw historical snapshots/CDC via `LEAD(...)`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'PIT (Point-In-Time) Helper Tables for Multi-SCD2 Star Joins',
        scenarioPrompt:
          'When analyzing historical account health on any arbitrary snapshot date `d`, an analyst has to range-join **four separate SCD2 tables** (`dim_account`, `dim_plan`, `dim_rep`, `dim_contract`) via 4 slow inequality joins (`d BETWEEN valid_from AND valid_to`)! How do Data Vault / Kimball teams turn 4 range joins into instant equi-joins?',
        options: [
          'Materialize a **Point-In-Time (PIT) Snapshot Bridge Table (`date_key, account_id, account_sk, plan_sk, rep_sk, contract_sk`)** pre-resolving each day’s active surrogate keys once in ETL—letting BI queries run fast integer **equi-joins (`=`)** instead of 4 slow inequality range joins!',
          'Convert all 4 tables to CSV.',
          'Drop SCD2 from 3 tables.',
          'Disable inequality joins in Snowflake.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Multiple `BETWEEN` inequality range joins prevent hash-joins in many query engines (triggering nested loops/inequality merges)! A **PIT (Point-In-Time)** table resolves `(entity_id, snapshot_date) -> all active SKs` once during nightly ETL so queries use pure fast hash equi-joins.',
          whyOptionsFail: [
            'Verified: PIT bridge tables replace slow multi-SCD2 inequality range joins with instant hash equi-joins.',
            'Makes joins far worse.',
            'Sacrifices required history.',
            'Impossible.',
          ],
          interviewerFollowUp:
            'Wait: if `fact_orders` ALREADY resolves and stores `account_sk`, `plan_sk`, and `rep_sk` at transaction load time, when do you STILL need a PIT table (e.g., for **daily point-in-time portfolio snapshots** where no transaction happened that day)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Type 0 Fixed Original Attributes (`original_signup_channel`, `birth_date`)',
        scenarioPrompt:
          'Marketing insists `dim_customer.first_acquisition_channel` MUST stay locked permanently to `"Organic Search"` from day 1 (even if later CRM syncs overwrite `source_channel`), while `current_plan` tracks SCD2 history. Which SCD type models immutable "never-overwrite" historical origin attributes?',
        options: [
          '**SCD Type 0 (Fixed/Passive)**: insert the initial value once on creation and explicitly **omit it from `UPDATE` / change-detection** thereafter (mixing Type 0 + Type 1 + Type 2 per column inside one table = Hybrid SCD)!',
          'SCD Type 1.',
          'SCD Type 4.',
          'TRUNCATE + INSERT.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Real production dimensions rarely apply ONE SCD type uniformly to every column—they mix per-column strategies: `first_acquisition_channel` = **Type 0** (immutable), `email` = **Type 1** (fix typos everywhere), `subscription_tier` = **Type 2** (versioned history)!',
          whyOptionsFail: [
            'Verified: SCD Type 0 freezes birth/origin attributes permanently inside mixed-SCD dimensions.',
            'Type 1 overwrites `"Organic Search"`.',
            'Type 4 is Mini-Dimension.',
            'Wipes origin attributes if source changed.',
          ],
          interviewerFollowUp:
            'What if `first_acquisition_channel` was initially `NULL` on an **inferred stub row** before CRM arrived—why should Type 0 allow filling `NULL -> value` *once* and then freeze thereafter?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'As-Of (`ASOF JOIN`) Simplifying SCD2 Point-in-Time Lookups in Snowflake/DuckDB/BigQuery',
        scenarioPrompt:
          'You have 500M `clicks (user_id, click_ts)` and a `user_segments_scd2 (user_id, valid_from, segment)` table (storing ONLY `valid_from`, without precomputed `valid_to`!). Instead of writing a `LEAD()` + inequality range join that explodes into nested loops, what modern SQL operator joins each click to the **latest `valid_from <= click_ts`** per `user_id` in one `$O(N \\log M)` sort-merge pass?',
        options: [
          '`CROSS JOIN` + `QUALIFY ROW_NUMBER()`.',
          '**`ASOF JOIN`** (`FROM clicks c ASOF JOIN user_segments_scd2 u MATCH_CONDITION (c.click_ts >= u.valid_from) ON c.user_id = u.user_id`)—natively supported in **Snowflake, DuckDB, ClickHouse, and Spark (`join` / `merge_asof`)** with zero Cartesian blowup!',
          '`NATURAL JOIN`.',
          '`UNION DISTINCT`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In classic SQL engines, range joins `click_ts >= valid_from AND click_ts < valid_to` often compile inefficiently! **`ASOF JOIN`** scans sorted timestamps per `user_id` via two pointers in single linear/sort-merge pass—order-of-magnitude faster for temporal lookups and ML feature joins!',
          whyOptionsFail: [
            'Matches every past version per click (`50x` intermediate row blowup before `QUALIFY`!).',
            'Verified: `ASOF JOIN` performs exact temporal point-in-time joins cleanly without intermediate blowup.',
            'Matches exact equality only.',
            'Stacks rows vertically.',
          ],
          interviewerFollowUp:
            'Note on BigQuery: if a dialect lacks `ASOF JOIN` syntax (Wait—BigQuery relies on range clustering/windowing or `GAP_FILL` / range join optimization), how do you keep a `click_ts >= valid_from AND click_ts < valid_to` join fast in BigQuery?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Re-Opening vs Extending Same-Attribute Flaps in SCD2',
        scenarioPrompt:
          'A flaky upstream sync accidentally sends `tier = "Silver"` on Tuesday, then reverts to `tier = "Gold"` on Wednesday (while Monday was `"Gold"`). What happens in standard SCD Type 2 vs naive `SELECT DISTINCT`?',
        options: [
          'Standard SCD2 writes **3 distinct non-overlapping timeline segments** (`Mon="Gold"`, `Tue="Silver"`, `Wed+="Gold"`) with **two distinct `customer_sk` values** for the two separate `"Gold"` eras—never merge Wednesday back into Monday’s `valid_to`, otherwise Tuesday creates an overlapping split timeline!',
          'Standard SCD2 deletes Tuesday silently.',
          'Both `"Gold"` rows must share the exact same `customer_sk` PK.',
          'SCD2 rejects changing back to a previous value.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'If `customer_sk` is hashed deterministically as `HASH(customer_id, valid_from)`, Monday’s `"Gold"` (`valid_from=Mon`) and Wednesday’s `"Gold"` (`valid_from=Wed`) cleanly get **distinct surrogate PKs** (`Mon` stays `[Mon, Tue)`, `Tue` stays `[Tue, Wed)`, `Wed` stays `[Wed, 9999)`). Trying to reuse Monday’s SK creates duplicate PKs or non-contiguous intervals!',
          whyOptionsFail: [
            'Verified: re-entering an earlier state opens a brand-new SCD2 version row with its own `valid_from` and surrogate key.',
            'Would erase Tuesday’s true historical state.',
            'Collides PK uniqueness or breaks contiguous intervals.',
            'Valid state returns happen routinely (cancel -> resubscribe!).',
          ],
          interviewerFollowUp:
            'Wait: what if someone hashes `customer_sk = HASH(customer_id, tier)` **WITHOUT `valid_from`**? Why does that crash with Duplicate Primary Key the moment any user downgrades and later re-upgrades?!',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Data Vault 2.0 (Hub, Link, Satellite) vs Kimball Star Schema for Multi-Source Audit',
        scenarioPrompt:
          'A global bank integrates 18 conflicting regional core-banking systems under strict regulatory lineage where raw source records MUST load in parallel at high speed with zero upfront business-rule cleansing, before feeding downstream Star Schemas. Which modeling pattern pairs **Hubs (business keys) + Links (relationships) + Satellites (SCD2 history)** for this raw-integration layer?',
        options: [
          'One Big Table directly from Kafka.',
          '**Data Vault 2.0** (`Hub` = unique business key + hash key; `Link` = many-to-many relationships; `Satellite` = append-only multi-source SCD2 attributes)—excelling as an auditable raw/business **Integration Vault** feeding user-friendly **Kimball Star Schema Gold Marts**!',
          'Pure 1-table CSV dump.',
          'Star Schema with no surrogate keys.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Data Vault 2.0 decouples immutable keys (`Hubs`), relationships (`Links`), and descriptive history per source (`Satellites`) using parallelizable hash keys—making multi-source parallel ingestion and full regulatory lineage super resilient, while Kimball Information Marts sit on top for fast BI consumption!',
          whyOptionsFail: [
            'OBT is a Gold consumption layer, terrible for 18-source raw integration.',
            'Verified: Data Vault 2.0 (`Hub + Link + Satellite`) shines in regulated multi-source enterprise integration before Kimball BI marts.',
            'Lacks key/history structure.',
            'Unrelated.',
          ],
          interviewerFollowUp:
            'Why do Data Vault teams STILL build **Kimball Star Schemas / PIT Tables** on top of the Vault before handing tables to Looker/Tableau analysts?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Checking Overlapping or Gapped SCD2 Intervals in CI (`dbt` Data Tests)',
        scenarioPrompt:
          'Before promoting an SCD2 `dim_customer` pipeline to production, what two SQL data-quality invariants MUST pass in CI (`dbt test`) to prove timeline integrity?',
        options: [
          '(1) **Max 1 active row per natural key** (`GROUP BY customer_id HAVING COUNTIF(is_current) != 1`), AND (2) **Zero overlapping intervals** (`LEAD(valid_from) OVER (PARTITION BY customer_id ORDER BY valid_from) != valid_to` -> catches gaps and overlaps simultaneously!)',
          'Verify `COUNT(*) > 0` only.',
          'Check `valid_from` is alphabetical.',
          'Ensure `customer_sk` equals `customer_id`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Checking `LEAD(valid_from) = valid_to` for all non-current rows + `COUNTIF(is_current) = 1` per `natural_key` mathematically proves contiguous, non-overlapping, unambiguous point-in-time joins!',
          whyOptionsFail: [
            'Verified: assert `is_current == 1` per entity and `valid_to == next_valid_from` across all SCD2 rows.',
            'Row count > 0 passes even with corrupt overlapping timelines!',
            'Timestamps aren’t alphabetical.',
            'In SCD2, multiple `customer_sk` versions map to one `customer_id`.',
          ],
          interviewerFollowUp:
            'What happens in downstream `fact_sales` revenue totals if **just 1 `dim_customer` row accidentally has `is_current = TRUE` twice** (`2` active rows) when an analyst runs `JOIN dim_customer ON id = id AND is_current`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'SCD2 Backfill Reconstruction From Immutable Daily Snapshots Using `LAG` + Gap-and-Island',
        scenarioPrompt:
          'You inherit 1,095 daily full-dump files of `crm_users` (`3 years`, 10M users/day = 10.95B raw rows!) and need to build a clean historical **SCD2 `dim_users`** table (`~35M` version rows) in ONE SQL backfill query. Which window pattern collapses consecutive identical daily dumps cleanly?',
        options: [
          'Run 1,095 sequential Airflow loops calling `MERGE` one day at a time.',
          '**Hash-Diff + `LAG()` Change Detection + `LEAD(snapshot_date)`**: compute `attr_hash` per `(user_id, snapshot_date)`, keep ONLY rows where `attr_hash IS DISTINCT FROM LAG(attr_hash) OVER (PARTITION BY user_id ORDER BY snapshot_date)` (plus first appearance!), then set `valid_to = COALESCE(LEAD(snapshot_date) OVER (...), DATE \'9999-12-31\')` in ONE parallel SQL pass!',
          'Take `SELECT DISTINCT *` ignoring `snapshot_date`.',
          'Keep all 10.95B rows inside `dim_users`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Wait—let’s check! Even if a user flipped `Gold -> Silver -> Gold`, standard `LAG(attr_hash) IS DISTINCT FROM attr_hash` triggers on BOTH `Gold -> Silver` AND `Silver -> Gold` cleanly (unlike `GROUP BY attr_hash` which would wrongly collapse non-contiguous islands!). Then `LEAD(snapshot_date)` immediately sets exact contiguous `valid_to` boundaries across all 3 years in ONE distributed pass!',
          whyOptionsFail: [
            'Running 1,095 sequential `MERGE` jobs takes days and huge write amplification.',
            'Verified: `LAG(attr_hash)` filter + `LEAD(snapshot_date)` reconstructs multi-year SCD2 cleanly in 1 distributed SQL query!',
            '`SELECT DISTINCT *` loses chronological ordering and cannot separate `Gold -> Silver -> Gold` transitions!',
            'Wastes 300x storage.',
          ],
          interviewerFollowUp:
            'Wait: what edge case occurs if a user temporarily **vanishes from Tuesday’s dump and reappears Thursday** (a temporary delete/gap!) when using plain `LEAD(snapshot_date)` without checking `next_snapshot_date != prev_day + 1`?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling Multiple Dimension Keys for "Current Snapshot" vs "Historical Snapshot" BI Views',
        scenarioPrompt:
          'To stop non-technical Looker/PowerBI users from accidentally double-counting across inactive SCD2 versions of `dim_customer`, what simple view + modeling convention keeps self-service BI safe?',
        options: [
          'Expose **`dim_customer_history` (all versions, joined via `customer_sk`)** for historical analysis, **AND** a thin View **`dim_customer_current` (`WHERE is_current = TRUE AND NOT is_deleted`, keyed on `customer_id`)** for current-state slicing—making it impossible to multiply rows when slicing by `customer_id`!',
          'Give everyone direct access only to raw Bronze CDC.',
          'Put `QUALIFY ROW_NUMBER()` inside Tableau custom SQL manually every time.',
          'Disable SCD2.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Analysts frequently join `dim_customer` on natural `customer_id` forgetting `AND is_current = TRUE`—multiplying orders 5x if a customer had 5 SCD2 versions! Exposing explicit **`dim_customer_current` (1 row per `customer_id`)** alongside **`dim_customer_history` (1 row per `customer_sk`)** prevents accidental fan-outs completely.',
          whyOptionsFail: [
            'Verified: separating `_current` (unique on `natural_id`) vs `_history` (unique on `surrogate_sk`) protects BI users from SCD2 fan-out bugs.',
            'Raw CDC lacks cleaning/governance.',
            'Relies on human memory.',
            'Loses historical state.',
          ],
          interviewerFollowUp:
            'How do `dbt` uniqueness tests (`unique` on `customer_sk` in history, `unique` on `customer_id` in `_current`) catch broken SCD2 merges before they hit Looker?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-modeling-03',
    setNumber: 38,
    trackId: 'modeling',
    trackSetIndex: 3,
    title: 'Star Schema vs One Big Table (OBT), Bridge Tables & Idempotent Backfills',
    focusSummary: 'Star Schema vs OBT compute/maintenance trade-offs, M:N Bridge Tables & weight factors, Nested Repeated ARRAY<STRUCT> in BigQuery vs flat Star, and backfill orchestration & reconciliation.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Examines advanced warehouse architecture choices—Star vs OBT vs BigQuery Nested Repeated Structs, Many-to-Many Bridge Tables, and multi-year idempotent backfills.',
        explanation:
          'Columnar cloud warehouses (BigQuery, Snowflake, DuckDB) lowered join penalties via fast vectorized hash/broadcast joins, sparking the **"Star Schema vs One Big Table (OBT)"** debate—plus BigQuery’s signature third option: **Nested & Repeated `ARRAY<STRUCT>`**! Choosing right requires balancing storage/ETL update blast-radius against BI tool compatibility (`Looker/Tableau` hate unnested explosion bugs) and **Many-to-Many Bridge Table** allocation math.',
        keyTerms: [
          {
            term: 'One Big Table (OBT)',
            definition: 'Pre-joining `fact` + all `dimensions` into one wide denormalized consumption table (`100–300` columns)—giving zero-join BI reads at the cost of massive backfill rewrites when a dimension label changes.',
          },
          {
            term: 'Many-to-Many Bridge Table (`Weighting Factor`)',
            definition: 'Resolves M:N relationships (e.g., 1 bank account shared by 2 co-owners, or 1 ticket tagged with 3 diagnoses) via a bridge holding `allocation_weight` (summing to `1.0` per entity) OR explicit unweighted warnings.',
          },
          {
            term: 'BigQuery `ARRAY<STRUCT>` (Repeated Nested Columns)',
            definition: 'Storing child line-items physically inside the parent order row (`orders` + `items[]`)—keeping header measures cleanly un-duplicated while keeping line items co-located with **zero distributed shuffle join**!',
          },
          {
            term: 'Idempotent Backfill Partition Swap',
            definition: 'Re-running historical date slices cleanly without double-counting or corrupting downstream Gold metrics, verified by automated source-to-target reconciliation (`SUM`, `COUNT`, `HASH_AGG`).',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Contrasts M:N Bridge Table fan-out corruption against proper Weighted Bridge vs Array/Unweighted isolation.',
        title: 'Fixing 2x Double-Counted Deposits on Joint Bank Accounts (M:N Bridge Trap)',
        input: 'Account `#777` holds `$10,000` and is jointly owned by Alice (`50%`) and Bob (`50%`). Joining `fact_balances` -> `bridge_account_owners` (`2` rows) -> `dim_customer` makes `SELECT SUM(balance)` return `$20,000`!',
        transformation:
          'Option A (Allocated Business Reporting): store `ownership_weight = 0.50` on `bridge_account_owners` and compute `SUM(balance * ownership_weight) = $10,000` (each owner credited `$5,000`). Option B (Non-Allocated/Impact View): explicitly expose `unweighted_exposed_balance` separately (`"Alice touches $10k, Bob touches $10k"`) and block naive `SUM()` across owners in the semantic layer!',
        output: 'Executive bank balance total stays strictly `$10,000` while supporting both per-owner exposure and allocated ownership.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives clear architectural rules for OBT vs Star vs `ARRAY<STRUCT>`, Bridge Tables, and Backfills.',
        steps: [
          {
            stepTitle: 'Step 1: Keep Silver Normalized/Dimensional Star, Reserve OBT Strictly for Gold BI Consumption',
            detail: 'Never make OBT your *only* source of truth! When a `dim_product.category` renames, rebuilding a 50 TB OBT from scratch hurts—keeping Silver Star + Gold OBT views/incremental marts isolates update blast radius cleanly.',
          },
          {
            stepTitle: 'Step 2: Use `ARRAY<STRUCT>` in BigQuery to Eliminate Header-Line Fan-Out Shuffles',
            detail: 'BigQuery stores `STRUCT` subfields in separate Capacitor columns physically—so querying header `shipping_fee` NEVER touches `items[]`, and `CROSS JOIN UNNEST(items)` runs locally in-memory on 1 worker with zero network shuffle!',
          },
          {
            stepTitle: 'Step 3: Document & Enforce Bridge Table Semantics (`Allocated` vs `Impact-Weighted`)',
            detail: 'Every M:N Bridge MUST declare either explicit fractional `weight_factor`s summing to `1.0` OR prohibit summing base fact dollars across the bridge directly.',
          },
          {
            stepTitle: 'Step 4: Throttle & Dependency-Order Multi-Year Backfills Cleanly',
            detail: 'Never blast 1,095 backfill DAG runs simultaneously into a shared warehouse pool—batch chunks (`30 days/run`), write to staging/isolated partition swaps, and verify row/sum parity before flipping production views!',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Prepares you to justify Star vs OBT vs BigQuery Nested schemas to Principal Architects and clients.',
        clarifyingChecks: [
          'Do downstream tools speak native `UNNEST(ARRAY<STRUCT>)` (BigQuery SQL) or require flat tabular relations (`Tableau/PowerBI/Excel`)?',
          'How often do dimension attributes retroactively mutate across 5 years of historical facts (`OBT` rewrite cost vs `Star` instant dim update)?',
          'In an M:N relationship (multi-tag tickets, joint accounts, multi-touch marketing attribution), do weights need to sum to `100%`?',
        ],
        baselineToOptimal:
          'Baseline uses OBT everywhere (forcing 50 TB rewrites on any typo fix in `dim_store`), joins M:N bridges blindly (2x–5x fan-out bugs), and runs unthrottled concurrent backfills. Optimal uses normalized/Star Silver + nested `ARRAY<STRUCT>` (in BigQuery) or selective Gold OBT marts + weighted M:N bridges + blue/green staged backfills.',
        commonTraps: [
          'Telling a Tableau/PowerBI client to move everything into BigQuery `ARRAY<STRUCT>` without exposing flattened views—most legacy BI tools break or misaggregate nested repeated arrays!',
          'Claiming *"OBT uses less compute than Star Schema because joins are eliminated"* WITHOUT counting the nightly compute cost of **rebuilding 50 TB of OBT** whenever a dimension updates!',
          'Joining an M:N Bridge Table in BI without multiplying by `weighting_factor` -> silent 300% metric inflation!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Star Schema vs One Big Table (OBT) Dimension-Update Blast Radius',
        scenarioPrompt:
          'A team replaces their 30 TB `fact_orders` + `dim_customers` Star Schema with a single massive denormalized **One Big Table (`obt_orders`, 120 columns, 45 TB)**. A week later, Marketing restructures 200 sales territory mappings inside `dim_customers`, requiring retroactive updates across 5 years of `obt_orders`! Why does OBT hurt badly here?',
        options: [
          'OBT cannot run `GROUP BY` queries.',
          'In a **Star Schema**, updating `dim_customers` rewrites **1 tiny 50 MB table in 2 seconds** (zero touches to 30 TB `fact_orders`!); in an **OBT**, territory attributes are duplicated across all 45 TB of order rows—forcing a **full 45 TB table rewrite** (massive BigQuery/Snowflake slot burn)!',
          'Star Schemas store more duplicate text than OBT.',
          'OBT forbids `WHERE` filters.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'This is the #1 architectural trade-off between Star Schema and OBT: Star optimizes **write/maintenance agility & small-dimension updates** (pay tiny broadcast join at read time, update dimensions in seconds); OBT optimizes **zero-join read simplicity** at the cost of massive rewrite amplification whenever denormalized dimensions change retroactively!',
          whyOptionsFail: [
            'OBT excels at fast single-table `GROUP BY` reads.',
            'Verified: dimension attribute changes trigger 2-second rewrites in Star vs multi-TB rewrites in OBT.',
            'OBT duplicates dimension attributes across billions of fact rows (though columnar RLE mitigates storage size, update rewrite cost still hits all 45 TB!).',
            'OBT filters cleanly.',
          ],
          interviewerFollowUp:
            'When IS an **OBT** genuinely the better choice (e.g., **immutable event-time snapshot analytics** + ML training datasets where attributes freeze at event time and never retroactively restate)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'BigQuery `ARRAY<STRUCT>` Avoiding Header-Detail Fan-Out & Network Shuffle',
        scenarioPrompt:
          'In BigQuery, an `orders` row (`shipping_fee = $10`) contains `line_items` (`1..20` items per order). Compare storing **2 separate flat tables** (`fact_orders` + `fact_order_items`) vs **1 nested table (`orders` with `items ARRAY<STRUCT<...>>`)**. What unique BigQuery physical advantage does `ARRAY<STRUCT>` deliver?',
        options: [
          'Subfields inside `items ARRAY<STRUCT>` are still stored **purely columnarly in Capacitor**, so summing `shipping_fee` reads ONLY header columns (zero fan-out!), AND querying `items` via `UNNEST(items)` joins items to their order **locally inside the exact same worker slot with zero distributed network shuffle**!',
          '`ARRAY<STRUCT>` converts the table into row-based JSON blobs.',
          'BigQuery bills 10x extra for nested columns.',
          'Tableau reads `ARRAY<STRUCT>` natively with zero flattening views.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'BigQuery Capacitor encodes nested repeated fields using Dremel **Repetition & Definition levels**—meaning every nested leaf (`items.sku`, `items.price`) sits in its own compressed column, header metrics NEVER fan out unless explicitly `UNNEST`ed, and parent-child joins happen co-located in memory with ZERO network shuffle!',
          whyOptionsFail: [
            'Verified: BigQuery `ARRAY<STRUCT>` preserves columnar pruning, prevents fan-out, and eliminates parent-child shuffle joins.',
            'Capacitor stores `STRUCT` subfields natively columnar (unlike raw JSON strings!).',
            'Column projection skips untouched `STRUCT` fields for free.',
            'BI tools like Tableau/PowerBI DO still need flat SQL views over `ARRAY<STRUCT>` (`LEFT JOIN UNNEST`)!',
          ],
          interviewerFollowUp:
            'Look closely at a subtle SQL bug with `FROM orders, UNNEST(items)`: why does comma-`UNNEST` silently **DROP orders whose `items` array is empty (`[]`)** unless you write **`LEFT JOIN UNNEST(items)`**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Many-to-Many Bridge Table Weighting Factor (`Account Co-Owners`)',
        scenarioPrompt:
          'A medical claim (`$1,000`) has 3 associated diagnosis codes (`Flu`, `Fever`, `Cough`) linked via `bridge_claim_diagnosis`. Analysts run `SELECT diagnosis, SUM(claim_amt) FROM fact_claims JOIN bridge ... GROUP BY 1` and panic when the **grand total across diagnoses equals `$3,000` (3x actual spend!)**. How do you handle this cleanly?',
        options: [
          'Either include an explicit **`allocation_weight`** on the bridge (e.g., `1/3` or primary-diagnosis `1.0 / 0.0`) for **additive allocated spend** summing to `$1,000`, OR label the unweighted join strictly as **"Diagnosis-Impacted Claim Exposure"** (prohibiting summing across diagnoses for grand totals)!',
          'Pick 1 diagnosis randomly and delete the other 2.',
          'Divide every `$1,000` claim by `10` blindly.',
          'Remove `bridge_claim_diagnosis` and put 10 `diag_1..diag_10` columns on `fact_claims`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Both "Impacted Exposure" (`$1,000` associated with Flu, `$1,000` with Fever -> non-additive across tags!) and "Allocated Cost" (`weight` sums to `1.0` -> additive `$1,000` total!) are valid business perspectives—explicitly labeling/weighting the Bridge Table stops analysts from accidentally summing non-additive exposures into a 3x fake grand total.',
          whyOptionsFail: [
            'Verified: explicit Bridge `allocation_weight` vs non-additive exposure separation prevents silent M:N fan-out sums.',
            'Loses clinical multi-diagnosis fidelity.',
            'Arbitrary distortion.',
            'Fixed `diag_1..diag_10` columns are terrible to query (`OR` across 10 columns!) and break when claim #400 has 12 diagnoses.',
          ],
          interviewerFollowUp:
            'Look at why fixed `diag_1, diag_2, diag_3` columns are such a common anti-pattern compared to a normalized **Bridge Table** (or `ARRAY` + `EXISTS` in BigQuery)—how do you enforce weight validation (`SUM(weight) = 1.0` per `claim_id`) in `dbt test`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Multi-Year Backfill Storm Overwhelming Downstream BI & Slots',
        scenarioPrompt:
          'You fix a subtle FX bug in a core `fact_revenue` dbt incremental model and trigger a **3-year (1,095-day) Airflow backfill** (`catchup=True, max_active_runs=64`). Within 10 minutes, all 64 parallel tasks hit BigQuery/Snowflake simultaneously, saturating warehouse slots/queues, failing `MERGE` locks, and starving daytime executive dashboards! How should multi-year backfills execute cleanly?',
        options: [
          'Increase `max_active_runs = 365` so it finishes even faster.',
          'Run **chunked sequential/low-concurrency batches (`30–90 day` partition chunks with `max_active_runs = 2–4`)** into a **Blue/Green shadow table (`fact_revenue_v2`)** on a separate backfill reservation/warehouse, validate reconciliation parity (`SUM`, `COUNT`, `HASH`), then atomically **swap/rename** into prod with zero BI outage!',
          'Delete `fact_revenue` first and leave dashboards blank for 8 hours.',
          'Turn off Airflow retries during backfill.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Blasting 1,095 daily jobs concurrently triggers lock/OCC conflicts, blows warehouse slot quotas, and leaves prod half-updated if aborted midway! Shadow **Blue/Green backfill in chunked batches** on isolated compute keeps live BI 100% isolated, validates parity upfront, and promotes atomically.',
          whyOptionsFail: [
            '365 concurrent writers triggers catastrophic queuing/OCC lock storms!',
            'Verified: Blue/Green shadow build + chunked batches + parity check + atomic swap is the gold-standard backfill pattern.',
            'Unacceptable 8-hour production downtime.',
            'Hides transient errors.',
          ],
          interviewerFollowUp:
            'Why is running **30-day or 90-day chunks** (e.g., 12–36 runs) dramatically cheaper & faster in BigQuery/Snowflake than running **1,095 tiny 1-day `MERGE` runs**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Pre-Aggregated Summary Fact Table Speeding Up BI While Staying Conformed',
        scenarioPrompt:
          'A retail Gold mart has a **50 Billion row** atomic `fact_pos_line_items` (scan cost ~$15 per ad-hoc query!). Meanwhile 85% of Looker queries only slice at **`(date, store, product_category)`** grain (`20 Million rows`, `1,000x` smaller!). How do you slash BI cost without breaking atomic drill-down?',
        options: [
          'Delete `fact_pos_line_items` and keep only the summary.',
          'Build an incremental **Conformed Aggregate Fact Table (`agg_pos_daily_category`)** sharing the exact same conformed dimensions (`dim_date`, `dim_store`, `dim_category`), and point default BI/Looker `aggregate_awareness` at the summary table while allowing drill-through to atomic `fact_pos_line_items` when SKU/receipt detail is requested!',
          'Force Looker to query `fact_pos_line_items` directly with `SELECT *`.',
          'Sample 1% of receipts.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Conformed **Aggregate Fact Tables** (Kimball Aggregate Navigation / Looker `aggregate_table` / Cube pre-aggregations) serve 85% of executive/category queries at 1/1,000th the scan cost while preserving full receipt-level drill-through in `fact_pos_line_items`.',
          whyOptionsFail: [
            'Receipt-level fraud & basket-affinity analytics still require atomic line-item grain.',
            'Verified: Aggregate Fact + Aggregate Awareness gives massive FinOps savings with lossless drill-through.',
            'Burns huge slots on every dashboard click.',
            'Destroys exact financial reconciliation.',
          ],
          interviewerFollowUp:
            'When building `agg_pos_daily_category`, why must you STILL avoid storing pre-computed `AVG(price)` or `COUNT(DISTINCT customer_id)` directly as naive integers (`store sum_sales + tx_count`, or `HLL_COUNT.INIT` sketches for distincts)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Source-to-Target Reconciliation (`MIN/MAX/SUM/HASH_AGG`) After Migration',
        scenarioPrompt:
          'You migrate a critical `fact_ledger` table (`8B` rows) from on-prem Teradata/Oracle into BigQuery/Snowflake. Before cutting over Finance, comparing `COUNT(*)` matches `8,000,000,000`—yet Finance rejects sign-off! Why is `COUNT(*)` insufficient, and what constitutes bulletproof **Source-to-Target Reconciliation**?',
        options: [
          '`COUNT(*)` only checks row count—two tables can have identical row counts while amounts dropped decimals, signs flipped, or timestamps shifted timezones! Automated reconciliation checks **`COUNT(*)`, `SUM(amount)` (per currency/partition), `COUNT(NULL)` per key column, `MIN/MAX(ts)`, and row-level checksum hashes (`BIT_XOR` / `HASH_AGG`)**!',
          'Compare table file size in bytes on disk.',
          'Spot-check the first 10 rows with `LIMIT 10`.',
          'Check `COUNT(*)` twice.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Decimal truncation (`10.99 -> 10`), UTC-vs-IST date shifts (`off-by-1 day`), and NULL coercion bugs pass `COUNT(*)` silently! Multi-layer reconciliation (counts + per-partition financial sums + null counts + order-independent `BIT_XOR(FARM_FINGERPRINT(...))` row checksums) proves bit-level equivalence cleanly.',
          whyOptionsFail: [
            'Verified: reconcile row counts + partitioned metric sums + null counts + row checksums (`BIT_XOR`).',
            'Compression differs completely across engines (Teradata vs Parquet/Capacitor).',
            'Misses 99.999999% of rows.',
            'Still blind to value corruption.',
          ],
          interviewerFollowUp:
            'Why is **`BIT_XOR(row_hash)`** (XORing every row’s hash per daily partition) such a neat trick for comparing 1 billion rows across two engines without sorting either table?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Star Schema vs OBT With BigQuery BI Engine / Snowflake Caching Limits',
        scenarioPrompt:
          'In BigQuery, an engineer loads a 200-column, 15 TB **OBT** (`obt_sessions`) into **BI Engine**, expecting sub-second dashboards—yet BI Engine refuses to accelerate half the queries or runs out of reservation RAM immediately! Why do narrow **Star Schemas** often stretch BI Engine / in-memory caches further than bloated OBTs?',
        options: [
          'A bloated 200-column OBT repeats massive redundant text strings (`product_description`, `campaign_utm_url`, `store_address`) across billions of rows, exhausting RAM/network deserialization even when compressed—whereas a **Star Schema** keeps 95% of descriptive text inside tiny dimension tables (`<100 MB` fit permanently in cache) and keeps `fact_sessions` super narrow!',
          'BI Engine forbids tables with >10 columns.',
          'Star Schema never joins anything.',
          'OBT stores strings uncompressed on disk always.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'While columnar storage compresses repeated strings on disk, *uncompressed/working column buffers* during scans, exports, and in-memory BI engines expand dramatically on ultra-wide OBTs! Keeping wide descriptive text in compact normalized dimensions lets narrow numeric-FK facts fly through caches cleanly.',
          whyOptionsFail: [
            'Verified: narrow Facts + small Dimensions keep hot in-memory caches dense and fast.',
            'Supports wide tables; memory footprint is what saturates.',
            'Star Schema joins facts to small dimensions cleanly.',
            'Disk uses dictionary/RLE compression; memory expansion hurts during processing.',
          ],
          interviewerFollowUp:
            'Look at **BigQuery Search Indexes** or **Snowflake Search Optimization**: when you DO have a single ultra-wide OBT log table (`300 columns`), why should `SELECT *` NEVER appear in BI SQL?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Entity-Attribute-Value (EAV) Anti-Pattern vs Typed Columns / `VARIANT` / JSON',
        scenarioPrompt:
          'To handle custom user profile fields without running `ALTER TABLE`, an engineer stores everything in an **Entity-Attribute-Value (EAV)** warehouse table (`user_id, attr_name, attr_value_string`) with 50 rows per user! Why does EAV cripple analytical warehouses and BI tools?',
        options: [
          'EAV turns a simple query like *"Find users in `CA` over age `30` with `tier = Gold`"* into an ugly **3-way self-join on a 10B-row table** (`AND` loses typed numeric/date comparison unless casted everywhere!), destroying columnar pruning! Prefer explicit typed columns for core attributes + a single **`JSON` / `VARIANT` / `MAP` column** for sparse long-tail custom keys!',
          'SQL cannot store strings inside `attr_value_string`.',
          'EAV runs 10x faster than columnar tables.',
          'BigQuery automatically pivots EAV tables silently.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'EAV is a notorious relational/analytical anti-pattern: forcing multi-attribute row filtering into N-way self-joins over untyped string blobs destroys columnar predicate pushdown (`age > "9"` sorts alphabetically before `"30"`!). Modern columnar warehouses give **typed core columns + `JSON`/`VARIANT` (sub-columnarized!)** for extensible long-tail attributes.',
          whyOptionsFail: [
            'Verified: replace EAV self-join nightmares with typed core columns + `VARIANT`/`JSON` for sparse custom fields.',
            'Storing numbers/dates as strings breaks range comparisons (`"100" < "20"`!) and columnar encoding.',
            'Far slower due to N-way self-joins and row explosion.',
            'Requires ugly manual `MAX(CASE WHEN ...)` pivots.',
          ],
          interviewerFollowUp:
            'In Snowflake or BigQuery `JSON` columns, what happens to `"9" < "30"` string comparison traps unless you extract with explicit typed casts (`JSON_VALUE_INT64` / `::NUMBER`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Multi-Touch Marketing Attribution Modeling (`First-Touch`, `Last-Touch`, `Linear`)',
        scenarioPrompt:
          'A customer clicked 4 ads (`Facebook -> Search -> Email -> Direct`) before buying `$100`. Product wants **Linear Attribution** (`$25` credit each) alongside **Last-Touch** (`$100` to Direct). Why should you model **`bridge_order_touchpoints`** (1 row per order-touchpoint with precomputed/dynamic weights) rather than hardcoding ONLY `last_touch_channel` onto `fact_orders`?',
        options: [
          'Hardcoding ONLY `last_touch_channel` destroys upper-funnel awareness visibility (`Facebook` always looks like `$0` ROI!) and blocks switching attribution windows (`7-day` vs `30-day`)—a **Bridge/Attribution table (`order_id, touchpoint_id, touch_rank, linear_weight, time_decay_weight`)** lets analysts query First, Last, Linear, and Time-Decay cleanly from one conformed model!',
          'Marketing only uses `Direct` traffic.',
          'Linear attribution always duplicates `$100` to `$400`.',
          'SQL cannot count touchpoints per order.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Modeling multi-touch paths in an attribution bridge table preserves exact fractional weights (`1.0 / COUNT(*) OVER (PARTITION BY order_id)` for Linear, exponential decay for Time-Decay, `rn=1` for First, `rn=last` for Last) so total attributed revenue ALWAYS reconciles cleanly to `$100`!',
          whyOptionsFail: [
            'Verified: an Attribution Bridge Table with normalized model weights keeps multi-model ROI exact and reconcilable.',
            'Destroys paid acquisition ROI measurement.',
            'Linear divides `$100 / 4 = $25` each so total sums strictly to `$100`.',
            'Window functions compute touchpoint ranks/counts trivially.',
          ],
          interviewerFollowUp:
            'Why is **Time-Window Bounding (`touchpoint_ts BETWEEN order_ts - 30 DAYS AND order_ts`)** essential before computing `COUNT(*) OVER (PARTITION BY order_id)` in that attribution bridge?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Handling Schema Evolution Inside Partitioned Star/OBT Backfills (`dbt on_schema_change`)',
        scenarioPrompt:
          'You add 2 new columns (`promo_tier`, `is_bundle`) to a 5-year incremental dbt Gold OBT model (`materialized=\'incremental\', on_schema_change=\'append_new_columns\'`). Next morning, the dashboard splits metrics weirdly because rows before today have `NULL` for `promo_tier` while today has `"VIP"`—yet nobody wants to wait 8 hours for `--full-refresh` on 50 TB! How should you plan schema-adding rollouts cleanly?',
        options: [
          'Always use `on_schema_change=\'fail\'` and manually drop the 50 TB table.',
          'Use `append_new_columns` (or **`sync_all_columns`**) for instant non-breaking forward rollout, **explicitly `COALESCE(promo_tier, \'LEGACY_UNTRACKED\')`** in downstream BI semantic definitions for pre-launch history (never silently grouping `NULL` into `"Other"` as if promo didn’t exist!), and only backfill historical partitions if upstream history genuinely contains those columns!',
          '`append_new_columns` automatically backfills 5 years of history.',
          'Delete all partitions older than today.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`append_new_columns` only alters metadata and populates new partitions—historical partitions keep `NULL`! Distinguishing *"feature didn’t exist before launch (`LEGACY_UNTRACKED`)"* from *"user had no promo (`NO_PROMO`)"* prevents distorted historical trendlines without unnecessary 50 TB full refreshes (while scoped chunked backfills fill history when source data *does* exist).',
          whyOptionsFail: [
            'Dropping a 50 TB prod table causes hours of outage.',
            'Verified: pair `append_new_columns` with explicit pre-launch sentinel handling (`LEGACY_UNTRACKED`) vs targeted backfill when source history exists.',
            'Never backfills historical rows automatically.',
            'Destructive data loss.',
          ],
          interviewerFollowUp:
            'Look at `dbt`’s `on_schema_change` options: what is the danger of blindly setting **`sync_all_columns`** (which also *drops* columns!) in production?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Calendar / Fiscal Dimension Traps (`4-5-4 Retail Calendar` vs Standard Gregorian)',
        scenarioPrompt:
          'A retail client’s Finance team closes months using a **4-5-4 Retail Calendar** (every fiscal month starts on Sunday and Year-over-Year compares exact weekends, e.g., Black Friday Week vs last year’s Black Friday Week!), whereas standard `DATE_TRUNC(\'month\', dt)` compares Saturday-heavy months against 4-weekend months! How do you model this cleanly?',
        options: [
          'Tell Finance to stop using 4-5-4 calendars.',
          'Pre-populate **`dim_date`** with BOTH **Gregorian (`cal_year, cal_month`)** AND **Fiscal (`fiscal_year, fiscal_quarter, fiscal_month_454, fiscal_week, ly_comparable_date_sk`)** columns—letting BI slice seamlessly by either calendar with zero complex date math in queries!',
          'Hardcode `CASE WHEN` 500-line SQL inside every dashboard.',
          'Shift timestamps by +3 days in `fact_sales`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Precomputing fiscal/retail 4-5-4 attributes, public holidays, and `prior_year_comparable_date` inside `dim_date` (~10,000 tiny rows for 30 years!) eliminates brittle BI date-offset hacks (`DATE_SUB(..., INTERVAL 364 DAY)`) and ensures every department matches Finance’s close dates identically.',
          whyOptionsFail: [
            'Retail finance relies on weekend-aligned 4-5-4 calendars for valid YoY store comps.',
            'Verified: `dim_date` is the single source of truth for custom fiscal/4-5-4 calendars and YoY comp mappings.',
            'Brittle, unmaintainable, and inconsistent across dashboards.',
            'Corrupts actual transaction timestamps!',
          ],
          interviewerFollowUp:
            'Why does a **52/53-week retail calendar** occasionally have a **53rd week** every ~5–6 years, and how does `ly_comparable_date` in `dim_date` keep YoY charts clean during Week 53?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Idempotent SCD / Fact Staging With Zero-Gap Blue-Green `VIEW` Swap',
        scenarioPrompt:
          'A nightly 45-minute full-rebuild Gold table `gold_customer_360` previously ran `CREATE OR REPLACE TABLE gold_customer_360 AS ...`, and whenever step 3 crashed at minute 40—or while `TRUNCATE + INSERT` ran—analysts saw empty tables or stale broken rows! What pattern makes full Gold rebuilds **100% atomic and zero-downtime**?',
        options: [
          'Build into **`gold_customer_360__next`** (staging), run automated `dbt test` quality gates (`not_null`, `unique`, `row_count >= 0.9 * prev`), and ONLY IF ALL TESTS PASS execute an atomic **`ALTER TABLE ... SWAP WITH`** (Snowflake) / metadata view pointer flip (BigQuery/Delta)!',
          'Run `TRUNCATE` first and tell analysts not to query between 02:00 and 03:00.',
          'Write directly into production row-by-row.',
          'Disable tests so jobs never fail.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'The **Write-Audit-Publish (WAP) / Blue-Green Swap** pattern guarantees downstream consumers NEVER see empty tables, partial batches, or failing-quality corrupt data: build in shadow -> run blocking DQ tests -> atomically swap/publish only green data!',
          whyOptionsFail: [
            'Verified: Write-Audit-Publish (`__next` -> DQ Tests -> Atomic Swap) eliminates partial/corrupt Gold visibility.',
            'Global teams query dashboards 24/7 across timezones.',
            'Exposes partial mid-load inconsistency.',
            'Ships broken numbers to executives silently.',
          ],
          interviewerFollowUp:
            'How does **Apache Iceberg / Nessie / LakeFS** support Write-Audit-Publish **inside a single table branch (`staging` branch -> DQ tests -> fast-forward merge to `main`)** without even maintaining `__next` table copies?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Pre-Joining High-Cardinality Dimensions in Fact vs Snowflake vs OBT Query Plans',
        scenarioPrompt:
          'Wait: when `fact_clicks` (100B rows) joins `dim_urls` (**2 Billion unique URLs**, `300 GB`!) inside Spark or BigQuery, why is that join dramatically slower than joining `fact_clicks` to `dim_countries` (`200` rows)—and how does that shape modeling?',
        options: [
          '`dim_countries` (`200` rows) easily **broadcasts in RAM** to every worker (`0` fact shuffle!), whereas a **2B-row `dim_urls` (`300 GB`)** cannot broadcast and forces a massive **100B-row distributed hash-shuffle** on every BI query! For ultra-high-cardinality lookups (`url_domain`, `is_malicious`), embedding frequently-filtered fields onto the Fact/OBT (or clustering both by `url_hash`) eliminates the 100B-row shuffle!',
          'Joining 200 rows takes the exact same network bandwidth as joining 2 billion rows.',
          'BigQuery automatically broadcasts 300 GB dimension tables to every slot.',
          'Always normalize `dim_urls` into 5 more snowflake tables.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Star Schema thrives when dimensions are **small enough to broadcast (`< ~100 MB–1 GB`)**! When a "dimension" grows to billions of rows (`dim_urls`, `dim_sessions`, `dim_devices` = hundreds of GB), joining it at BI runtime causes huge distributed shuffles—promoting key filter fields (`domain`, `device_os`) directly onto the Fact/Gold mart eliminates giant runtime shuffles.',
          whyOptionsFail: [
            'Verified: distinguish small broadcastable dimensions (Star!) from billion-row giant entities (promote hot fields or pre-join!).',
            '200 rows = ~10 KB broadcast; 2B rows = 300 GB distributed shuffle!',
            'No engine broadcasts 300 GB to thousands of slots cleanly.',
            'More joins make massive shuffles even worse.',
          ],
          interviewerFollowUp:
            'What if `dim_devices` IS 500M rows (`100 GB`), yet only **top 1% power users** generate 60% of `fact_clicks`—what happens to that distributed hash-shuffle unless skewed keys are salted or broadcast-split?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Naming Conventions & Self-Documenting Star Schema Clarity',
        scenarioPrompt:
          'An analytics repo mixes table names like `orders_v2_final`, `temp_cust`, `mart_sales_all`, and inconsistent column names `custId`, `customer_key`, `cid`. What simple modeling standard drastically speeds up onboarding and prevents broken BI joins?',
        options: [
          'Enforce consistent prefixes (**`stg_`, `int_`, `dim_`, `fact_`, `bridge_`, `obt_`**), `snake_case` naming, explicit **`_sk` vs `_id`** distinction (`customer_sk` surrogate vs `customer_id` natural), and explicit UTC suffixes (`_at_utc`, `_date`) documented in `schema.yml`!',
          'Number tables `t1`, `t2`, `t3`.',
          'Keep `v2_final_REAL` suffixes in production.',
          'Name surrogate and natural keys identically (`id` everywhere).',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Clear physical conventions (`dim_`, `fact_`, `_sk` vs `_id`, `_utc`, `_usd`) immediately tell engineers and LLM SQL agents the grain, key semantics, currency, and timezone of every column without reading 500 lines of source code!',
          whyOptionsFail: [
            'Verified: disciplined naming (`dim_`/`fact_`, `_sk`/`_id`, `_utc`) prevents accidental bad joins and builds trust.',
            'Unreadable.',
            'Creates confusion over which table is canonical.',
            'Calling both SK and NK `id` causes silent wrong-key joins (`fact.customer_sk = dim.customer_id`!).',
          ],
          interviewerFollowUp:
            'Why is explicitly naming **`_sk`** vs **`_id`** especially valuable when onboarding **GenAI Text-to-SQL agents** onto your warehouse schema?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Idempotent Incremental Lookback Window (`WHERE event_date >= MAX - 3 DAYS`) vs Watermark Gaps',
        scenarioPrompt:
          'A dbt incremental model filters `WHERE updated_at > (SELECT MAX(updated_at) FROM {{ this }})`. Upstream writes rows with `updated_at = 09:58`, commits late at `10:02`, while the dbt run executed at `10:00` (seeing max `09:59` from another transaction)—**permanently missing the `09:58` transaction**! How do production incremental models eliminate late-commit blind spots?',
        options: [
          'Apply an explicit **overlapping safety lookback window** (`>= DATE_SUB(MAX(event_date), INTERVAL 3 DAY)`) paired with **`incremental_strategy = \'merge\'` (unique_key) or `insert_overwrite` (partitioned!)** so late-arriving commits within the 3-day horizon get picked up cleanly and idempotently!',
          'Switch to `SELECT *` full-refresh every 5 minutes on 50 TB.',
          'Subtract `0 seconds` from `MAX(updated_at)`.',
          'Disable `unique_key`.',
        ],
        correctIndex: 0,
        debrief: {
          whyCorrectWorks:
            'Pure `>` high-watermarking assumes zero clock skew and zero late-arriving/uncommitted transactions! Adding a conservative lookback buffer (`-3 days` or `-2 hours`) combined with idempotent `unique_key` `MERGE` or partition `insert_overwrite` catches stragglers reliably every single run.',
          whyOptionsFail: [
            'Verified: overlapping lookback window + idempotent `MERGE`/`insert_overwrite` closes late-arrival gaps cleanly.',
            'Full-refreshing 50 TB every 5 minutes bankrupts compute.',
            'Doesn’t fix uncommitted/late stragglers.',
            'Without `unique_key`, overlapping lookback duplicates rows!',
          ],
          interviewerFollowUp:
            'In BigQuery, why is **`insert_overwrite` scoped to the last 3 `DATE` partitions** (`partition_by` + static/dynamic partition replacement) dramatically cheaper than running a multi-TB `MERGE` over the whole table when `unique_key` isn’t even needed?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Late-Arriving Facts vs Missing Dimension Members ("Unknown `-1` / Placeholder SK")',
        scenarioPrompt:
          'Streaming checkout events (`fact_orders`) arrive in real time via Kafka seconds **before** the nightly CRM `dim_customers` batch job creates the new customer’s dimension row! An `INNER JOIN fact_orders f JOIN dim_customers d ON f.customer_sk = d.customer_sk` silently drops **$420K of brand-new customer checkouts** from daily revenue! How do dimensional modelers handle late-arriving dimensions cleanly?',
        options: [
          'Drop orphan orders until tomorrow and hope revenue catches up.',
          'Either **assign a deterministic Surrogate Key (`FARM_FINGERPRINT(customer_id)`) + insert an inferred placeholder member (`"Inferred / Pending Enrichment"`)** in `dim_customers` immediately (later hydrated cleanly without mutating `fact_orders`!) OR use **`LEFT JOIN` + `-1 (Unknown)` fallback** so **100% of fact dollars never vanish**!',
          'Pause all customer checkouts until the nightly CRM job finishes.',
          'Hardcode all new customers under `customer_sk = 1` (first real customer!).',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Never use `INNER JOIN` on fact-to-dimension joins if missing dimensions drop real financial transactions! Creating an **inferred placeholder dimension member** (keyed deterministically by hash of natural `customer_id`, later overwritten in place with full CRM attributes) keeps fact tables immutable and revenue 100% intact!',
          whyOptionsFail: [
            'Dropping real customer orders understates live daily GMV.',
            'Verified: Inferred placeholder dimension rows (or `-1 Unknown` + `LEFT JOIN`) prevent silent fact dollar loss.',
            'Halting live checkouts for batch ETL kills revenue.',
            'Assigning real `customer_sk = 1` corrupts that real customer’s lifetime spend.',
          ],
          interviewerFollowUp:
            'Why is using a **deterministic hash surrogate key (`FARM_FINGERPRINT(customer_id)`)** far cleaner for late-arriving facts than an auto-increment `SEQUENCE` integer?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Multi-Currency `fact_orders` + Point-in-Time FX Conversion Modeling',
        scenarioPrompt:
          'Your global marketplace accepts payments in `EUR`, `INR`, `JPY`, and `USD`. Storing ONLY `amount_usd` computed at today’s spot FX rate makes historical 2024 Q1 revenue jump up and down every single day as currency rates fluctuate! How should multi-currency financial facts be modeled?',
        options: [
          'Convert all history dynamically at query time using `CURRENT_FX_RATE`.',
          'Store **three explicit monetary fields at exact transaction grain**: **`local_amount` + `local_currency_code`** (exact immutable source truth) AND **`amount_usd_at_tx_ts`** (pre-converted using **`dim_fx_rates` `ASOF` transaction date**)—while optionally joining `dim_fx_rates` for `"Constant Currency"` executive views cleanly labeled!',
          'Round all currencies to `USD 1:1`.',
          'Store mixed `EUR` and `INR` inside one single `amount` column without a currency code column.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Financial accounting requires **both** exact original tender (`1,000 EUR`) AND locked transaction-date USD (`$1,085.20` using that day’s spot FX rate) so yesterday’s audited ledger NEVER drifts when EUR/USD moves tomorrow—while Constant-Currency FP&A analysis remains explicitly opt-in!',
          whyOptionsFail: [
            'Re-valuing 2024 closed revenue daily at today’s spot rate violates accounting immutability completely.',
            'Verified: Persist `local_amount + currency_code` AND locked `tx_date_usd` (`ASOF` FX join) cleanly.',
            '1:1 conversion between `JPY` and `USD` inflates numbers 150x.',
            'Summing unlabelled mixed currencies (`1000 JPY + 1000 EUR`) is mathematical nonsense.',
          ],
          interviewerFollowUp:
            'What happens if `dim_fx_rates` has **weekend gaps** (no Saturday/Sunday ECB market feed)—how do you join Saturday orders cleanly without producing `NULL` USD revenue?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Data Vault 2.0 (`Hub`, `Link`, `Satellite`) vs Kimball Star Schema Trade-Offs',
        scenarioPrompt:
          'A regulated European bank asks when to use **Data Vault 2.0 (`Hubs`, `Links`, `Satellites`)** in their Silver Integration Layer vs going straight to **Kimball Star Schema (`dim_` / `fact_`)** for BI!',
        options: [
          'Data Vault 2.0 replaces Star Schema directly for PowerBI/Tableau end-user dashboards.',
          '**Data Vault 2.0 excels in the audit-heavy Raw/Integration (`Silver`) Layer** when integrating **15+ disparate source systems** cleanly with full insert-only historical lineage (`Hub` = business key, `Link` = M:N relationship, `Satellite` = time-tracked attributes per source)—**and you STILL expose Kimball Star Schema / OBT views in Gold (`Mart`)** so BI doesn’t suffer 12-table Hub/Link/Sat joins!',
          'Data Vault forbids historical tracking.',
          'Kimball Star Schema cannot support SCD Type 2.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Data Vault 2.0’s modular `Hub-Link-Satellite` structure absorbs multi-source schema changes and strict auditability gracefully without rewriting historical joins—yet querying raw Hubs/Links/Satellites directly from Tableau requires 10+ joins! Best practice pairs **Vault (optional Silver integration for complex multi-ERP enterprises) -> Kimball/OBT (Gold BI presentation)**.',
          whyOptionsFail: [
            'Direct BI over normalized Hubs/Links/Satellites generates slow 10-way join queries analysts hate.',
            'Verified: Vault suits multi-source audit-heavy Silver integration; always present Kimball Star/OBT marts in Gold.',
            'Insert-only Satellites specifically excel at full audit history.',
            'Kimball invented classic SCD Type 2 dimensions.',
          ],
          interviewerFollowUp:
            'For a fast-moving 20-person tech startup with 2 clean Postgres/Stripe sources, why is jumping straight to full Data Vault 2.0 almost always **over-engineering** vs dbt Silver + Kimball Gold?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Conformed Dimensions ("Bus Matrix") Stopping Cross-Department Metric Wars',
        scenarioPrompt:
          'Marketing built `mkt_customers` (mapping `country="USA"`) and Sales built `sales_accounts` (mapping `country="United States"`). When executives join Marketing Ad Spend vs Sales Closed Won Revenue by region, **USA shows zero sales and United States shows zero ad spend**! What Kimball discipline fixes this permanently?',
        options: [
          'Tell executives never to compare Marketing spend against Sales revenue.',
          'Implement **Conformed Dimensions (`dim_customer`, `dim_geography`, `dim_date` shared via Kimball Bus Matrix)**—one governed canonical dimension table referenced identically by *every* fact table (`fact_ad_spend` and `fact_sales`), guaranteeing identical keys, names, and hierarchies across departments!',
          'Add `LIKE "%US%"` fuzzy filters in Tableau.',
          'Let Marketing and Sales maintain 2 separate diverging `dim_date` fiscal calendars too.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Drill-across analytics (`Compare Ad Spend vs Closed Revenue by Region/Segment`) only works when multiple fact tables share **Conformed Dimensions** (`identical keys & standardized attribute values`)! One canonical `dim_geography` and `dim_date` eliminates broken cross-department `JOIN`s.',
          whyOptionsFail: [
            'ROI attribution (`Ad Spend -> Revenue`) is the #1 reason warehouses exist!',
            'Verified: Conformed Dimensions across fact tables enable clean enterprise drill-across BI.',
            'Fuzzy `LIKE` hacks fail on `"UK" / "United Kingdom" / "GB"` and destroy performance.',
            'Diverging calendars worsen cross-team confusion.',
          ],
          interviewerFollowUp:
            'In **BigQuery / dbt**, how do **dbt Mesh / Public Models (`access: public`)** enforce Conformed Dimensions across separate domain teams?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Nested `STRUCT / ARRAY` (`REPEATED RECORD`) vs Exploded Narrow Rows in BigQuery',
        scenarioPrompt:
          'You model 50 billion e-commerce sessions (`1 session -> average 18 click events`) in BigQuery. Storing everything flat (`50B * 18 = 900B rows`) duplicates heavy session metadata (`user_agent`, `utm_campaign`, `geo_country`) **18x** and forces costly self-joins to answer *"Did a session contain BOTH `view_item` AND `checkout`?"* What BigQuery-native model cuts storage 60% and speeds funnel queries 10x?',
        options: [
          'Serialize the 18 events as one big unparsed JSON string.',
          'Model **1 row per `session_id` with a nested `events ARRAY<STRUCT<event_ts, event_name, sku_id>>`** (native BigQuery `REPEATED RECORD`)—keeping session attributes stored ONCE without 18x duplication and evaluating session funnels cleanly via fast local `EXISTS(SELECT 1 FROM UNNEST(events) ...)` with **zero distributed shuffle**!',
          'Split into 18 separate `event_1..event_18` columns.',
          'Use `CROSS JOIN` on 900B flat rows.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In BigQuery Capacitor columnar storage, **`ARRAY<STRUCT<...>>`** physically stores pre-joined child events **co-located right inside the parent session’s columnar stripes**! Funnel checks (`viewed X then bought Y`) scan via local `UNNEST(events)` per row with **zero multi-billion-row distributed hash-shuffle** and zero 18x parent attribute bloat!',
          whyOptionsFail: [
            'Plain JSON strings lose columnar compression and strong sub-field pruning.',
            'Verified: Pre-joined `ARRAY<STRUCT>` keeps parent attributes lean and executes intra-session funnels shuffle-free!',
            'Fixed `event_1..event_18` columns truncate long 200-click sessions and break SQL queries horribly.',
            '`CROSS JOIN` on 900B rows causes massive slot blowups.',
          ],
          interviewerFollowUp:
            'When does a parent-child relationship become **too skewed** for `ARRAY<STRUCT>` in BigQuery (hint: `user_id` with **10 million clicks** hitting the 100 MB row size limit!)?',
        },
      },
    ],
  }),
];
