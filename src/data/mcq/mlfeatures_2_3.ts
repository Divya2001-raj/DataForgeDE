import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const MLFEATURES_SETS_2_3: McqSet[] = [
  buildMcqSet({
    id: 'mcq-mlfeatures-02',
    setNumber: 43,
    trackId: 'mlfeatures',
    trackSetIndex: 2,
    title: 'Training/Serving Skew, PSI/KS Drift Detection & Vertex AI Feature Store',
    focusSummary: 'Diagnosing silent training-serving feature skew, Population Stability Index (PSI) vs Kolmogorov-Smirnov (KS) vs Jensen-Shannon drift checks, null-rate spikes, schema drift, and Vertex AI Feature Store Online Serving architectures.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Explains how Data Engineers detect silent model degradation in production—long before lagging business metrics collapse.',
        explanation:
          'An ML model rarely throws a Python `500` error when its input data breaks; instead, it happily outputs confident, terribly wrong predictions! An upstream mobile app update changes `"US"` to `"USA"`, a currency bug converts cents to dollars (`100x` drop), or holiday shopper behavior shifts feature distributions. Without continuous **Training-Serving Skew Monitoring** and **Feature Drift Detection (`PSI`, `KS-test`, `L-infinity` categorical drift, null-rate alerts)** wired into **Vertex AI Model Monitoring / Feature Store**, silent degradation costs millions before Finance notices.',
        keyTerms: [
          {
            term: 'Training-Serving Skew vs Concept Drift vs Data Drift',
            definition: '**Training-Serving Skew** = pipeline/code bug causing live serving features to diverge from training baseline *right now*; **Data (Covariate) Drift** = genuine shift in real-world input distribution $P(X)$; **Concept Drift** = shift in real-world relationship $P(Y|X)$ (e.g., macro inflation changing credit risk at the same income).',
          },
          {
            term: 'Population Stability Index (PSI)',
            definition: 'Industry-standard binned distribution shift metric comparing Baseline vs Current numeric/categorical buckets (`sum((actual% - expected%) * ln(actual% / expected%))`): `< 0.1` negligible, `0.1–0.25` moderate alert, `> 0.25` major shift requiring investigation!',
          },
          {
            term: 'Kolmogorov-Smirnov (`KS`) Two-Sample Test',
            definition: 'Non-parametric continuous distribution drift test measuring max vertical gap between Baseline and Serving CDFs—great for continuous numeric features, though tiny shifts trigger false positives (`p < 0.05`) at 10M+ rows unless effect size is checked!',
          },
          {
            term: 'Vertex AI Feature Store (BigQuery-Backed)',
            definition: 'Google Cloud managed Feature Store connecting **BigQuery views/tables** directly as Offline Feature Groups and syncing them to **Bigtable** or **Optimized (In-Memory Vector/KV)** Online Serving nodes with built-in monitoring and IAM governance.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Walks through catching a catastrophic $1.2M upstream ETL currency unit change via PSI and null monitoring within 15 minutes.',
        title: 'Catching an Upstream Currency Unit Change Before Checkout Conversion Crashes',
        input: 'Payments microservice switches `order_amount` from **cents** (`4999`) to **dollars** (`49.99`) during an undocumented deploy.',
        transformation:
          'Online inference logs stream to BigQuery every 5 minutes. Scheduled **Feature Drift Monitor** compares today’s hourly `order_amount` histogram against the training baseline: **`PSI` spikes from `0.02` to `1.84`** (far above `0.25` critical threshold!) while model output stays HTTP 200.',
        output: 'Automated PagerDuty alert fires within 15 minutes citing `order_amount PSI=1.84`, auto-pauses automated retraining, and rolls back the feature transformation or triggers hotfix mapping.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives a practical monitoring & Vertex AI Feature Store ops checklist.',
        steps: [
          {
            stepTitle: 'Step 1: Monitor Both Statistical Drift (`PSI` / `JS`) AND Hard Data-Quality Gates',
            detail: 'Check `null_rate`, `zero_rate`, `min/max bounds`, and `unseen_categorical_pct` FIRST—many "drift" incidents are actually broken upstream ETL pipelines writing `NULL` or `0`!',
          },
          {
            stepTitle: 'Step 2: Prefer Effect-Size Metrics (`PSI`, `Wasserstein`, `JS`) Over Raw `p-value` at Scale',
            detail: 'With 5 million daily rows, a tiny harmless `0.1%` age shift gives `KS p-value = 0.0001`! Alert on magnitude thresholds (`PSI > 0.20`, `L-inf > 0.15`), not raw p-values alone.',
          },
          {
            stepTitle: 'Step 3: Persist Training Feature Baseline Statistics as Immutable Artifacts',
            detail: 'Save exact histogram bin edges, quantiles, mean/std, and categorical vocab counts alongside every registered model version in Vertex AI Model Registry.',
          },
          {
            stepTitle: 'Step 4: Gate Automated Retraining on Upstream Data Quality & Concept Checks',
            detail: 'Never auto-retrain on corrupted live feeds—require schema + null-rate + skew gates before a scheduled pipeline fits new model weights!',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Helps you distinguish data bugs, covariate drift, concept drift, and metric selection traps in ML platform interviews.',
        clarifyingChecks: [
          'Are serving feature logs actually persisted and compared against the *exact* training distribution (Training-Serving Skew), or only compared day-over-day?',
          'Is the feature continuous, sparse high-cardinality categorical, or an embedding vector?',
          'When drift fires, do we have ground-truth delayed labels yet, or must we rely on input/prediction drift proxies first?',
        ],
        baselineToOptimal:
          'Baseline has zero feature monitoring—teams learn weeks later when revenue drops. Optimal logs sampled live inference payloads to BigQuery, tracks Skew + Drift (`PSI`/`L-inf`/Nulls) per feature weighted by SHAP importance, and integrates Vertex AI Feature Store sync SLAs.',
        commonTraps: [
          'Alerting on `KS p < 0.05` across 10M rows -> hundreds of false-positive Slack alerts daily causing total alert fatigue!',
          'Comparing **today vs yesterday** ONLY (day-over-day drift) -> misses **gradual multi-month drift** AND completely misses **day-1 Training-Serving code skew**!',
          'Auto-retraining nightly blindly when an upstream bug turned `income` into `0` -> bakes broken zeros straight into the new model!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'False-Positive `KS p-value` Alert Storm at Large Scale',
        scenarioPrompt:
          'You wire a daily Kolmogorov-Smirnov (`scipy.stats.ks_2samp`) drift alert comparing 80 features between training (`500K` rows) and yesterday’s live inference (`12M` rows) with threshold `p_value < 0.01`. Every single morning **76 of 80 features page on-call** even though model AUC hasn’t budged! Why is `p < 0.01` failing here, and what metric fixes it?',
        options: [
          'Lower `p_value` slightly to `0.009`.',
          'At `N = 12M` rows, standard hypothesis tests have near-infinite statistical power—even a trivial, harmless `0.2%` mean wobble yields `p ≈ 0`! Switch to **effect-size / distance metrics** like **Population Stability Index (`PSI > 0.2`)**, **Jensen-Shannon Divergence**, or **KS statistic magnitude `D > 0.1`** rather than raw `p-values`!',
          'Switch from `ks_2samp` to `t-test` on `12M` rows.',
          'Sample only 5 rows per day so `p` stays high.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`p-value` asks *"Is the difference statistically non-zero?"*, NOT *"Is the shift large enough to matter?"* At millions of rows, virtually every real-world feature fails `p < 0.01`. Distance/effect-size measures (`PSI`, `JSD`, `KS D-statistic`) measure actual distribution overlap magnitude independent of sample count `N`!',
          whyOptionsFail: [
            '`0.009` vs `0.01` still evaluates near `0.0000` at 12 million rows.',
            'Verified: Effect-size metrics (`PSI`, `JSD`, `KS D`) stay stable at 10M+ rows without alert storms.',
            'A `t-test` suffers the exact same `N -> infinity => p -> 0` behavior AND misses variance/bimodal shifts!',
            '5 rows has zero power to detect real pipeline outages.',
          ],
          interviewerFollowUp:
            'How do you prioritize which drifted features actually wake up on-call vs logging a warning (hint: feature importance)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Day-Over-Day Drift Blindness vs Baseline Training-Serving Skew',
        scenarioPrompt:
          'Your monitoring dashboard computes feature drift strictly by comparing **Today vs Yesterday** in production. When you deploy Model `v4` on Tuesday, an encoding bug silently maps `"mobile_ios"` to `"unknown"` in serving—and keeps doing it Wednesday, Thursday, Friday. Why did the Today-vs-Yesterday monitor stay green all week?',
        options: [
          'The encoding bug only affected Friday.',
          'Comparing Today vs Yesterday only triggers a single transient spike on Tuesday (or misses if gradual) and treats Wednesday’s broken state as normal! To catch **Training-Serving Skew**, you MUST compare **Live Serving Features directly against the immutable Training Baseline Artifact**!',
          'Categorical columns cannot drift.',
          'You needed a deeper neural network.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Day-over-day monitors suffer from baseline creep—once broken data flows for 24 hours, yesterday IS broken, so today looks "consistent"! True Skew Detection always anchors live logged inference vectors directly against the **saved training dataset distribution** used to fit `v4`.',
          whyOptionsFail: [
            'The bug broke serving continuously from Tuesday onward.',
            'Verified: Always compare live serving logs directly against the **Training Baseline**, not just yesterday.',
            'Categorical unseen-token drift (`L-inf`) is one of the most common production ML failures.',
            'Model architecture doesn’t fix upstream serving feature mapping skew.',
          ],
          interviewerFollowUp:
            'Why should you run **both** Training-vs-Serving Skew checks AND Window-vs-Prior-Window Drift checks?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Curing High-Cardinality Categorical Vocabulary Drift (`L-infinity`)',
        scenarioPrompt:
          'Your recommendation model encodes `merchant_category` across 40 known categories. An upstream billing partner renames `"FOOD_DELIVERY"` to `"MEAL_DELIVERY"` and `"GROCERY"` to `"GROCERIES"`. Numeric PSI monitors report zero drift, yet live click predictions tank! How do you catch categorical shifts reliably?',
        options: [
          'Run numeric `StandardScaler` on strings.',
          'Track **Categorical Drift (`L-infinity` max absolute probability shift across buckets + `unseen_category_rate`)** comparing live values against the training vocabulary baseline—raising an immediate alert whenever `OOV / unseen_rate` jumps above threshold!',
          'Silently hash strings into random floats without logging OOV.',
          'Drop `merchant_category` completely.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '`L-infinity` norm (`max |P_train(c) - P_live(c)|`) and **Out-of-Vocabulary (OOV) / Unseen Category Rate** pinpoint string taxonomy renames immediately—whereas numeric quantiles/KS ignore strings completely.',
          whyOptionsFail: [
            '`StandardScaler` cannot run on categorical strings.',
            'Verified: `L-infinity` + OOV unseen-category rate monitoring catches string taxonomy breaks cleanly.',
            'Silent feature hashing (`MurmurHash`) masks `"FOOD_DELIVERY" -> "MEAL_DELIVERY"` silently without alerting anyone!',
            'Removing merchant category discards critical user intent signal.',
          ],
          interviewerFollowUp:
            'Why is **Feature Hashing (`HashingVectorizer`)** dangerous without an upstream OOV/taxonomy monitor when partners rename enums?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Vertex AI Feature Store Sync Architecture (`BigQuery` -> `Online Store`)',
        scenarioPrompt:
          'You use **Vertex AI Feature Store (BigQuery-centric architecture)** with a scheduled BigQuery feature view `fg_user_metrics`. Your fraud API needs **< 10 ms p99** online reads, yet team members debate `Bigtable` vs `Optimized` online store type and how fresh features get there. How does Vertex AI Feature Store handle sync cleanly?',
        options: [
          'It runs a live `SELECT` against BigQuery on every HTTP call.',
          'You register BigQuery tables/views as **Feature Groups**, attach them to **Feature Views** inside an **Online Store (`Bigtable` for scale/general KV or `Optimized` for ultra-low-latency / vector ANN)**, and configure **cron or continuous sync schedules** that materialize incremental deltas automatically!',
          'You export CSVs manually into Cloud Storage and read them with pandas inside Cloud Run.',
          'Vertex AI Feature Store only supports batch scoring, not online APIs.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Vertex AI Feature Store separates **Feature Registry/Offline (`BigQuery` Feature Groups)** from **Online Serving (`FeatureOnlineStore` + `FeatureView` sync)**. Choosing `Bigtable` handles massive multi-terabyte entity tables smoothly, while `Optimized` adds in-memory / vector-search acceleration with sub-10ms tail latency.',
          whyOptionsFail: [
            'Online Store reads NEVER hit BigQuery per request—they read pre-synced Bigtable/Optimized nodes.',
            'Verified: BigQuery Feature Groups + automated FeatureView sync to Bigtable/Optimized Online Store gives <10ms serving.',
            'Manual CSVs inside Cloud Run don’t scale and lack incremental sync/versioning.',
            'Online `FetchFeatureValues` gRPC/REST endpoints are specifically built for real-time low-latency inference.',
          ],
          interviewerFollowUp:
            'In Vertex AI Feature Store sync, how does providing a dedicated **`feature_timestamp`** column enable **incremental** sync instead of full-table reloads?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Weighting Drift Alerts by Feature Importance (`SHAP` / Gain)',
        scenarioPrompt:
          'Your tabular pricing model uses **120 features**. One morning 4 features drift (`PSI = 0.35`): Feature #118 (`user_avatar_file_size_bytes`, `0.02%` SHAP importance) and Feature #1 (`geo_demand_supply_ratio`, `34%` SHAP importance). How should an enterprise ML platform prevent alert fatigue while never missing real risk?',
        options: [
          'Page on-call equally for all 120 features whenever `PSI > 0.25`.',
          'Combine **Drift Magnitude × Feature Importance (`PSI × SHAP_importance`)** into a **Predicted Impact / Severity Score**—paging Tier-1 on-call immediately when top-driver features shift (`geo_demand_supply_ratio`) while routing low-importance shifts to a weekly digest!',
          'Monitor only 1 feature total and ignore the other 119.',
          'Turn off all feature monitoring and alert only on monthly revenue.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Not all features matter equally! Drift in a 0.02% tail feature rarely moves predictions, whereas a 0.25 PSI shift in the #1 SHAP feature threatens immediate revenue loss. Importance-weighted drift (and **Prediction Output Drift** on `y_hat`!) keeps alerts sharp and actionable.',
          whyOptionsFail: [
            'Treating avatar size drift identically to demand-supply ratio drift burns out on-call engineers.',
            'Verified: Importance-weighted drift (`Drift × SHAP`) + Prediction Drift balances precision and noise.',
            'Ignoring 119 features misses collective multi-feature drift.',
            'Monthly revenue lags weeks behind silent model failures.',
          ],
          interviewerFollowUp:
            'Why is monitoring **Prediction Output Drift (`P(y_hat)`)** a great complementary safety net alongside input feature drift?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Auto-Retraining Poisoned Pipelines (Feedback Loop Corruption)',
        scenarioPrompt:
          'An automated Airflow/Vertex Pipeline retrains your recommendation model every Sunday night on the latest 30 days of feature logs. On Friday an upstream Dataflow job accidentally wrote `0.0` into `user_30d_clicks` for 100% of users. Why is automated Sunday retraining dangerous without Data Quality Circuit Breakers?',
        options: [
          'Retraining cleans corrupted zeros automatically.',
          'Auto-retraining **learns that `user_30d_clicks` is useless constant `0.0`**, permanently destroying its weight—so even AFTER you fix Dataflow on Monday, the Sunday model ignores `user_30d_clicks` until the next retrain! Always gate retraining DAGs with **skew/null/variance circuit breakers**!',
          'Python refuses to fit gradient boosted trees when a column is `0.0`.',
          'Sunday retraining costs 2x more on weekends.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Continuous training without data-quality gates automates **catastrophic self-poisoning**! When a broken feature becomes constant `0` or `NULL`, tree/neural models drop its predictive weight to zero and promote a degraded model—locking in damage even after upstream ETL is fixed.',
          whyOptionsFail: [
            'Training optimizes weights on whatever data you feed it—including garbage zeros.',
            'Verified: Pre-training Data Quality & Variance Circuit Breakers stop bad data from corrupting model weights.',
            'XGBoost/LightGBM silently ignores zero-variance columns without throwing an error.',
            'Cloud compute pricing doesn’t double on Sundays.',
          ],
          interviewerFollowUp:
            'What **Champion vs Challenger Evaluation Gate** should ALSO stand between a newly retrained model and production promotion?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling `PSI` Division-by-Zero on Empty Histogram Bins',
        scenarioPrompt:
          'You implement `PSI = sum((actual_pct - expected_pct) * ln(actual_pct / expected_pct))` in Python for daily feature monitoring. Overnight a new sensor spike lands 3 rows in a previously empty bucket (`expected_pct = 0.0`), crashing your entire monitoring job with `ZeroDivisionError / inf`! What standard numerical fix prevents this cleanly?',
        codeSnippet: `# Broken PSI calculation on sparse bucket:
psi = np.sum((actual_pct - expected_pct) * np.log(actual_pct / expected_pct))`,
        codeLanguage: 'python',
        options: [
          'Drop every bucket where `expected_pct == 0` or `actual_pct == 0`.',
          'Use **Quantile-based training bin edges** (so every expected bin starts populated ~10%) AND apply small **Laplace / epsilon smoothing** (`np.clip(pct, 1e-6, None)`) before division/log, keeping `-inf` / `+inf` bucket tails cleanly bounded!',
          'Replace `ln` with `sqrt`.',
          'Catch `ZeroDivisionError` and return `psi = 0.0`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Equal-width bins create empty tails, while equal-frequency (**quantile**) baseline bins ensure non-zero `expected_pct`—and clipping (`np.clip(pct, 1e-6, None)`) handles unexpected live empty/new extreme buckets cleanly without distorting PSI or crashing jobs!',
          whyOptionsFail: [
            'Dropping `actual_pct == 0` buckets hides total disappearance of an active segment!',
            'Verified: Quantile binning + small epsilon clipping keeps PSI numerically safe and sensitive to tail spikes.',
            '`sqrt` violates the KL-divergence symmetry property that defines PSI.',
            'Returning `psi = 0.0` on an extreme out-of-bounds spike hides the exact incident you needed to catch!',
          ],
          interviewerFollowUp:
            'Wait—if you use **10 quantile bins** whose outermost edges are `[min_train, ..., max_train]`, what happens to live serving values **greater than `max_train`**?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Concept Drift (`P(Y|X)`) When Input Feature Drift (`P(X)`) Is Zero',
        scenarioPrompt:
          'Your credit-scoring input features (`income`, `credit_utilization`, `age`) show **`PSI < 0.03`** (virtually zero input drift!). Yet 60 days later, default rates among borrowers with identical features **double** due to sudden interest-rate hikes and layoffs! Why did input drift monitors stay silent, and how do you detect Concept Drift early?',
        options: [
          'Lower PSI threshold from `0.25` to `0.001`.',
          'This is pure **Concept Drift (`P(Y | X)` changed while `P(X)` stayed stable)**: no input monitor can see `P(Y | X)` changing without labels! Track **delayed ground-truth performance (`AUC`, `Calibration Error / Brier Score`)** as labels mature, plus fast **short-term proxy outcomes** (e.g., 14-day missed payment vs 90-day default)!',
          'Add 50 more histogram bins to PSI.',
          'Increase Redis TTL.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Input drift monitors only see `X`, never `Y`. Macroeconomic shocks alter borrower behavior *at the exact same `X`* (`Concept Drift`). Detecting it early requires continuous **delayed label join pipelines** tracking calibration/AUC plus **early-proxy labels** (first-payment delinquency at day 15 rather than charge-off at day 180)!',
          whyOptionsFail: [
            'Even `PSI = 0.001` won’t fire if `P(X)` genuinely didn’t move.',
            'Verified: Concept drift requires delayed ground-truth label joins + fast early-proxy target monitoring.',
            'More bins on `X` still know nothing about `Y`.',
            'Redis TTL cannot detect macroeconomic shifts.',
          ],
          interviewerFollowUp:
            'When Concept Drift hits fast (e.g., COVID-19 travel shift in March 2020), why is **training exclusively on a 3-year uniform window** harmful unless you **recency-weight** recent weeks?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Detecting Silent Missing-Value Sentinel Drift (`-1`, `0`, `"N/A"`)',
        scenarioPrompt:
          'Your upstream ETL converts missing `customer_age` values from `NULL` into `-1` (`COALESCE(age, -1)`). One week an upstream API glitch leaves 65% of ages missing, writing `-1` everywhere. Your `null_rate` monitor reports **`0.0% nulls`**! How should feature monitors catch sentinel failures?',
        options: [
          'Delete the `null_rate` monitor completely.',
          'Configure **Explicit Sentinel & Domain Range Checks** (`pct_equal_to(-1)`, `pct_outside([0, 120])`, `mode_concentration_pct`) alongside `PSI`—so a spike in `-1` or `0` fires immediately even with zero SQL `NULL`s!',
          'Cast `age` to `STRING`.',
          'Wait until `NULL`s appear naturally.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Sentinel masking (`-1`, `0`, `9999`, `"unknown"`) fools naive `IS NULL` monitors completely! Production Great Expectations / Vertex Model Monitoring checks combine range bounds (`0 <= age <= 120`), exact sentinel frequency alerts, and mode-dominance alerts (`top_1_value_pct > 50%`).',
          whyOptionsFail: [
            'You still need `null_rate` monitoring—just augmented with sentinel & range checks.',
            'Verified: Range assertions + sentinel frequency + mode concentration catch masked upstream failures immediately.',
            'Casting `-1` to `"-1"` hides the failure further.',
            'Because `COALESCE` removes SQL `NULL`s, waiting for `NULL`s means waiting forever.',
          ],
          interviewerFollowUp:
            'Why is keeping raw `NULL` (rather than `COALESCE(age, 0)`) almost always superior in modern warehouse Feature Tables for numeric columns like `age` or `credit_score`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Embedding Vector Drift Monitoring (`Centroid Shift` & `Cosine Distribution`)',
        scenarioPrompt:
          'Your search-ranking model consumes a **768-dimensional float embedding vector** from a text encoder. Running 768 separate 1D `PSI` alerts floods dashboards with unreadable noise whenever phrasing shifts slightly! How do ML platform teams cleanly monitor drift on **high-dimensional embeddings**?',
        options: [
          'Only check whether `len(embedding) == 768`.',
          'Monitor **embedding-space summary metrics**: **Cosine distance of daily batch centroid vs training centroid**, **Fréchet / Maximum Mean Discrepancy (`MMD`)**, **average L2 norm** (catches broken normalization!), and **PCA-projected / UMAP cluster drift**!',
          'Convert the 768 floats to integers and run SQL `COUNT(DISTINCT)`.',
          'Ignore drift on embedding inputs completely.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Individual embedding dimensions are rotated latent coordinates without isolated meaning—768 independent 1D PSI checks produce endless false alarms and miss diagonal semantic shifts. Tracking **Centroid Cosine Drift**, **MMD / Wasserstein in reduced PCA top-k dimensions**, and **vector L2 norm** detects both model-version swaps and real semantic domain shifts cleanly!',
          whyOptionsFail: [
            'Length 768 stays constant even if an upstream team silently upgraded `text-embedding-004` to `005`—completely scrambling geometry!',
            'Verified: Centroid cosine distance, L2 norm checks, and MMD/PCA drift cleanly monitor dense embedding spaces.',
            'Truncating unit-normalized `[-1, 1]` floats to integers collapses almost everything to `0`!',
            'Silent embedding model version mismatches are a top cause of sudden search ranking drops.',
          ],
          interviewerFollowUp:
            'What happens immediately if an upstream team swaps `embedding_v1` -> `embedding_v2` in Bigtable without re-indexing or retraining the downstream ranker?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Time-Zone & Locale String Formatting Skew',
        scenarioPrompt:
          'Training features in BigQuery extracted `hour_of_day = EXTRACT(HOUR FROM event_ts AT TIME ZONE "UTC")`. In online serving, a Node.js Lambda ran `new Date(eventTs).getHours()` on a Frankfurt EC2 container configured to `Europe/Berlin` (`UTC+2`)! Predict what happens in production.',
        options: [
          'Nothing—`EXTRACT(HOUR)` always matches `.getHours()`.',
          '**Systematic 2-hour Training-Serving Skew** (plus Daylight Saving jumps!): peak lunchtime signals shift by 2 hours, degrading time-of-day click/fraud calibration silently! Enforce **`UTC` everywhere explicitly (`getUTCHours()`)** and validate parity via automated **golden row equivalence tests**!',
          'Node.js automatically translates `Europe/Berlin` to BigQuery’s timezone.',
          'Store `hour_of_day` as a float with 6 decimals.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Host OS local timezone (`new Date().getHours()`, `datetime.now()` without `tz=timezone.utc`) is one of the sneakiest Training-Serving Skew bugs in production! Explicit UTC functions + **golden-record parity unit tests** running both Offline SQL and Online serving code on identical inputs catch this pre-deploy.',
          whyOptionsFail: [
            '`.getHours()` uses the runtime host’s local timezone, not UTC.',
            'Verified: Enforce explicit UTC everywhere and run Offline-vs-Online golden-row equivalence tests in CI.',
            'Node.js has zero awareness of how BigQuery compiled training SQL.',
            'Decimal precision has nothing to do with timezone offsets.',
          ],
          interviewerFollowUp:
            'Wait—what if your model actually WANTS **user local wall-clock hour** (because 8 PM breakfast ads in Tokyo vs New York mean completely different things)? How do you compute that skew-free?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Feature Store Fan-Out Latency (`N+1` Entity Lookups in Ranking)',
        scenarioPrompt:
          'Your home-feed ranker scores **400 candidate videos** for 1 user on every page load (`< 25 ms` total budget). A developer writes a `for video_id in candidates:` loop calling `feature_store.fetch(entity_id=video_id)` sequentially over gRPC—taking **680 ms**! What two optimizations drop that to **~6 ms**?',
        options: [
          'Run `SELECT *` from BigQuery once.',
          'Use **Batch Multi-Get (`FetchFeatureValues` / Bigtable `readRows` batch keys)** sending all 400 `video_id` keys in **one single parallelized RPC** + fetch `user_id` features **once** (never 400 times) + optional local L1 cache for ultra-hot head videos!',
          'Score only 3 videos per user.',
          'Switch from gRPC to XML over SOAP.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            '400 sequential `1.7ms` network round trips = `680ms` pure RTT waste! Batching all 400 `video_id` keys into one `MultiGet` RPC parallelizes server-side Bigtable lookups cleanly down to ~4–8ms, and fetching `user_features` once avoids 399 redundant reads.',
          whyOptionsFail: [
            'BigQuery cold query latency exceeds hundreds of milliseconds even for a single query.',
            'Verified: Batch `MultiGet` RPC + single `user_id` read + optional hot-item L1 cache achieves ~6ms p99.',
            'Reducing candidate pool from 400 to 3 destroys recommendation relevance.',
            'XML/SOAP adds massive serialization overhead compared to protobuf gRPC.',
          ],
          interviewerFollowUp:
            'What happens in Bigtable if one viral video ID gets requested **50,000 times/second** across all users (`hot tablet`), and how does an **L1 TTL cache** on the ranker fix it?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Detecting Silent Floating-Point Rounding / Serialization Skew (`JSON` vs `Parquet`)',
        scenarioPrompt:
          'Offline training reads `float64` features directly from BigQuery Parquet; live serving reads the same features from an internal REST microservice serializing floats as formatted strings (`"0.12"` rounded to 2 decimal places) or `float32`! On tight tree split thresholds like `score <= 0.124`, 14% of live predictions flip! How do you diagnose subtle precision skew?',
        options: [
          'Assume `"0.12"` and `0.1249` behave identically.',
          'Run **Shadow Replay Parity Audits**: compare the **live logged feature vector** against an **offline batch backfill recomputed at the exact same `(entity_id, timestamp)`** row-by-row, asserting `max_abs_diff < 1e-6`—exposing precision truncation immediately!',
          'Remove all floating-point features from the model.',
          'Increase tree depth to 20.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Exact **row-level Shadow Reconciliation** (`logged_online_value` vs `offline_recomputed_value` for the exact same `prediction_id`) catches rounding truncation, float32 precision loss, stale sync lag, and null-imputation divergence immediately!',
          whyOptionsFail: [
            'Decision tree splits like `<= 0.124` are discontinuous step functions—rounding `0.1249 -> 0.12` flips branches completely!',
            'Verified: Row-level Online-vs-Offline reconciliation checks (`abs_diff < tol`) expose precision & serialization skew.',
            'Removing floats cripples almost every continuous ML feature.',
            'Deeper trees create even *tighter* split thresholds, worsening sensitivity to precision skew.',
          ],
          interviewerFollowUp:
            'Why is **Protobuf / Binary gRPC (`double` / `float64`)** preferred over text JSON when serving dense float vectors and sensitive tree features?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Vertex AI Feature Store Sync Lag & Stale Online Feature Detection',
        scenarioPrompt:
          'Your BigQuery feature pipeline finishes at 02:00 UTC, and a scheduled Vertex Feature Store sync pushes updates to Bigtable. Yesterday BigQuery hit a slot bottleneck and finished at 05:30 UTC, so Bigtable served **yesterday’s stale data during morning peak** while dashboards showed everything green! What observability metric was missing?',
        options: [
          'CPU utilization of the Kubernetes UI pod.',
          '**End-to-End Data Freshness Lag (`NOW() - MAX(feature_timestamp)` inside the Online Store)** plus **Sync Job Completion SLO Alerts**, verifying not just that sync *ran*, but that **new timestamps actually landed in Bigtable before 06:00 UTC**!',
          'Total number of rows in BigQuery.',
          'Cloud Billing monthly invoice total.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A sync job running at 02:30 UTC succeeds ("green!") even if the upstream BigQuery table hasn’t updated yet (`synced 0 fresh rows`)! True freshness SLO monitoring checks **`NOW() - feature_ts`** inside the target **Online Store** directly!',
          whyOptionsFail: [
            'UI CPU has nothing to do with upstream feature freshness.',
            'Verified: Measuring `NOW() - MAX(feature_ts)` directly in the Online Store catches silent empty/late syncs.',
            'Total historical row count stays high even when today’s partition failed to arrive.',
            'Monthly billing doesn’t detect a 4-hour morning freshness SLA miss.',
          ],
          interviewerFollowUp:
            'If morning sync misses the 06:00 UTC deadline, how can serving inspect the returned **`feature_timestamp` metadata** to degrade gracefully?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Jensen-Shannon Divergence vs KL Divergence for Monitoring',
        scenarioPrompt:
          'A junior engineer replaces `PSI` with raw **KL Divergence `KL(P || Q)`** in your monitoring script and asks why it outputs `Infinity` on minor rare-bucket variations and gives different numbers depending on argument order `(P, Q)` vs `(Q, P)`. Why is **Jensen-Shannon Divergence (`JSD`)** or symmetric `PSI` preferred?',
        options: [
          '`KL` only works on integers.',
          '**KL Divergence is asymmetric and explodes to `+infinity`** whenever `Q(x) = 0` where `P(x) > 0`; **Jensen-Shannon Divergence** (`0.5*KL(P||M) + 0.5*KL(Q||M)`) is strictly **symmetric, smooth, and bounded cleanly in `[0, 1]`** (base 2), making threshold alerts reliable across all features!',
          '`JSD` runs 100x faster because it ignores probabilities.',
          '`KL` cannot compare two histograms.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Bounded `[0, 1]` symmetry makes `JSD` effortless to standardize across 100 heterogeneous monitoring dashboards without `inf` crashes—just like `PSI` (`KL(P||Q) + KL(Q||P)`) is explicitly symmetrized KL.',
          whyOptionsFail: [
            '`KL` operates on probability distributions, not integers.',
            'Verified: JSD is symmetric, non-exploding, and bounded in `[0, 1]`, solving raw KL’s `inf` blowups.',
            '`JSD` still reads the full histogram probabilities.',
            '`KL` compares histograms—it just explodes when any denominator bin hits zero.',
          ],
          interviewerFollowUp:
            'Wait: why is `PSI` (essentially symmetrized KL `sum((P-Q)*ln(P/Q))`) STILL widely used in credit/fintech despite needing epsilon smoothing?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Feedback-Loop / Selection Bias in Drift & Retraining Data',
        scenarioPrompt:
          'Your loan-approval model **rejects** 70% of risky applicants (`score > 0.6`). Six months later you retrain on approved loans only (because you never observe repayment labels for rejected loans!). Your calibration drifts horribly upward on borderline applicants! What bias is this, and how do ML/Data teams mitigate it?',
        options: [
          'Hash collision bias.',
          '**Selection / Censorship Bias (Feedback Loop)**: training ONLY on model-approved survivors systematically under-samples high-risk applicants! Mitigate using **controlled random exploration (`epsilon-greedy` / small holdout approvals)** or **Reject Inference / Inverse Propensity Weighting (`1 / P(approved)`)** tracked cleanly in the Feature/Label Warehouse!',
          'Train for 10x more epochs on the approved loans.',
          'Remove `score > 0.6` from test logs.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Models alter the very world they observe—you never learn ground-truth outcomes for actions the model blocked! Logging exploration propensities (`p_explore`) in your warehouse enables **Inverse Propensity Weighting (IPW)** or bounded exploration cohorts to keep future training sets unbiased.',
          whyOptionsFail: [
            'Nothing to do with hashing.',
            'Verified: Controlled exploration + propensity logging / IPW counters selection feedback loops.',
            'More epochs on biased survivors overfit survival bias even harder.',
            'Hiding test logs ignores the bias.',
          ],
          interviewerFollowUp:
            'What exact extra column MUST the serving pipeline log alongside every prediction to enable valid **Inverse Propensity Weighting** later?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Feature Store Vector + Scalar Hybrid Online Serving (Vertex AI)',
        scenarioPrompt:
          'For real-time semantic product ranking, your API needs to run **Approximate Nearest Neighbor (ANN) vector search** over 5M item embeddings AND return 15 live item features (`in_stock`, `discount_pct`, `rating`) updated every 5 minutes—all in **< 20 ms** without syncing two separate vector + Redis databases manually! Which Vertex AI Feature Store mode solves this natively?',
        options: [
          'BigQuery `ML.DISTANCE` full scan per request.',
          '**Vertex AI Feature Store `Optimized` Online Store with Embedded Vector Search**: serves both **streaming/scheduled tabular features AND ANN vector embeddings** out of a single BigQuery-backed Feature View (`SearchNearestEntities`) in milliseconds!',
          'Download a 15 GB FAISS file to every Cloud Function on cold start.',
          'Run `ORDER BY cosine_similarity` in Cloud SQL Postgres without pgvector.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Keeping FAISS/Pinecone synchronized with a separate Redis feature store often causes stale stock bugs (recommending out-of-stock items!). Vertex AI Feature Store `Optimized` mode indexes embeddings and synced scalar features inside one unified BigQuery-backed store with inline `SearchNearestEntities` filtering.',
          whyOptionsFail: [
            'BigQuery full-scan vector distance takes seconds, not <20ms.',
            'Verified: Vertex Feature Store Optimized mode unifies ANN embeddings + live synced tabular features cleanly.',
            'Downloading 15 GB per serverless cold start blows startup timeouts and RAM limits.',
            'Unindexed Postgres exact cosine scan collapses at 5M vectors.',
          ],
          interviewerFollowUp:
            'Why is keeping `in_stock = true` filtering tightly coupled inside the **same Feature View** critical for e-commerce conversion?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Schema Drift Between Training Features & Serving Payload',
        scenarioPrompt:
          'You retrain `churn_v5` adding 2 new columns (`promo_used_30d`, `app_version_major`). Training succeeds and registers `churn_v5`, yet when serving receives requests from an older Online Feature View schema missing those 2 columns, live predictions throw `KeyError` or align columns in wrong positional order (`numpy` array shift)! What prevents column misalignment permanently?',
        options: [
          'Always index numpy arrays by integer position `X[:, 0..42]` without column names.',
          'Bind an explicit **Feature Schema Contract / FeatureView Version (`schema_hash`, typed named mapping)** into the model artifact so serving validates exact feature names/dtypes—and deploy **Feature View `v2` backfill BEFORE promoting `churn_v5`** (never positional numpy arrays without name validation)!',
          'Ignore `KeyError` and pass zeros to random columns.',
          'Manually email engineers the column list in Slack.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Positional arrays (`float[43]`) silently scramble features if two columns swap order! Binding named schema metadata (`feature_names`, `dtypes`, `feature_view_version`) directly to the model artifact + deploying schema-aligned Feature Views ahead of model rollout prevents positional bugs and `KeyError` crashes.',
          whyOptionsFail: [
            'Positional indexing without named validation causes silent catastrophic feature scrambling whenever columns reorder!',
            'Verified: Immutable FeatureView versioning + explicit named schema contracts bound to the model prevent mismatches.',
            'Passing zeros to shifted positions silently ruins accuracy.',
            'Manual Slack messages do not enforce runtime deployment ordering.',
          ],
          interviewerFollowUp:
            'What deployment sequence ("Expand-and-Contract") lets you roll out `churn_v5` with 2 extra features while `churn_v4` is still taking canary traffic with zero downtime?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Subpopulation / Slice Drift Masked by Global Averages',
        scenarioPrompt:
          'Global daily monitoring reports `PSI = 0.04` (green!) across all traffic, and overall conversion AUC looks fine. Yet in **Japan (`JP`, 4% of global traffic)**, a broken address-parser sets `postal_code_valid = 0` for 100% of JP checkouts—tanking JP revenue by 40%! Why did global monitoring miss it, and how do you catch slice failures?',
        options: [
          'Global PSI is broken; switch to global mean.',
          '**Simpson’s / Aggregation Dilution**: a 100% outage inside a 4% market only shifts the global average by 4%! Configure **Sliced Feature & Prediction Drift Monitoring (`GROUP BY country`, `platform`, `tenant_tier`)** on key Tier-1 business segments!',
          'Drop Japan from training data.',
          'Lower global PSI threshold to `0.001` (causing 100% noise everywhere else).',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Global aggregates routinely hide catastrophic failures in minority geos, iOS vs Android, or high-value enterprise tiers! Evaluating feature null rates, PSI, and prediction distributions **per key business slice (`country`, `os`)** catches localized breaks in minutes without creating global noise.',
          whyOptionsFail: [
            'Global mean suffers the exact same 4% dilution.',
            'Verified: Dimension-sliced monitoring (`country`, `platform`) prevents small-segment outages from hiding in global averages.',
            'Dropping markets destroys business.',
            'A tiny global threshold triggers false alerts everywhere while still missing small localized breaks.',
          ],
          interviewerFollowUp:
            'If you slice by `(country × device × payment_method)` yielding 2,000 tiny slices of 5 rows each, how do you avoid noisy alerts on low-volume slices?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Checking Feature Serving Latency Breakdown (Network vs KV vs Model)',
        scenarioPrompt:
          'Your scoring endpoint p99 jumped from `18 ms` to `95 ms`. Looking at OpenTelemetry distributed traces, `model.predict()` takes **`4 ms`**, while `feature_store.fetch()` takes **`88 ms`**. Which two fixes cut `feature_store.fetch()` back under `10 ms`?',
        options: [
          'Convert your XGBoost model to PyTorch.',
          'Check **regional colocation** (serving pod in `us-central1` calling Bigtable in `europe-west1` adds ~85ms cross-ocean RTT!) AND prune unused redundant features / switch to **batch column-family projection** in a colocated Online Store!',
          'Add 10 more CPU cores inside `model.predict()`.',
          'Increase `max_depth` of the trees.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Distributed traces immediately prove `model.predict()` (4ms) isn’t the bottleneck—`feature_store.fetch()` (88ms) is! Cross-region RTT (`us` <-> `eu`), oversized unused feature blobs (reading 500 unused columns), or cold gRPC connections are classic culprits.',
          whyOptionsFail: [
            'Swapping model frameworks only affects the 4ms `predict()` span, ignoring the 88ms feature fetch!',
            'Verified: Regional colocation + reading only required feature columns cuts Online Store fetch < 10ms.',
            'More CPU on `predict()` saves at most 1–2ms.',
            'Deeper trees slow `predict()` down without touching the 88ms fetch.',
          ],
          interviewerFollowUp:
            'Why is maintaining **persistent gRPC channel pools** (vs opening fresh TLS connections per request) huge for Feature Store p99 latency?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-mlfeatures-03',
    setNumber: 44,
    trackId: 'mlfeatures',
    trackSetIndex: 3,
    title: 'TFRecord / WebDataset Sharding, Embedding Backfills & Feature Pipeline SLOs',
    focusSummary: 'Why millions of small JPEG/Parquet files starve GPUs, TFRecord/WebDataset sequential shard streaming, Shuffle Buffer bias, BigQuery -> GPU ETL bottlenecks, idempotent embedding backfills, and ML data SLOs.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Covers the Data Engineering infrastructure that feeds GPUs and Vector DBs at petabyte scale—where poorly sharded storage leaves $30,000/hr GPU clusters idling at 8% utilization.',
        explanation:
          'Training a computer-vision or multimodal model over **20 million individual 80 KB JPEG/GeoTIFF tiles** stored directly in Cloud Storage (`gs://tiles/000001.jpg ...`) spends 92% of GPU time waiting on HTTP `GET` metadata round trips! Production ML Data Engineering packs small assets into **100–300 MB sequential shards (`TFRecord`, `WebDataset .tar`, or `Parquet`)**, streams them with **parallel prefetching**, applies **global deterministic shuffling** to prevent epoch ordering bias, and runs **versioned, rate-limited embedding backfills** with strict pipeline SLOs.',
        keyTerms: [
          {
            term: 'Small-File I/O GPU Starvation',
            definition: 'Reading millions of tiny files individually from GCS/S3 triggers one network TLS/HTTP metadata call per sample (~15–40 ms each), throttling expensive GPUs to <10% utilization regardless of total bandwidth!',
          },
          {
            term: 'Sequential Sharded Formats (`TFRecord` / `WebDataset` / `Ray Data Parquet`)',
            definition: 'Packing thousands of training records/images contiguously into ~100–250 MB shard files so distributed GPU workers stream large sequential reads at multi-GB/s throughput.',
          },
          {
            term: 'Shuffle Buffer Trap (`tf.data.Dataset.shuffle(1000)`)',
            definition: 'If training records were written sorted by class (`all cats first, then all dogs`) into shards and your GPU only uses an in-memory `shuffle(1000)` buffer, every mini-batch contains **only cats** for 500 steps—destroying gradient descent! Always **pre-shuffle globally during ETL shard generation**!',
          },
          {
            term: 'Embedding Model Version Backfill',
            definition: 'Upgrading an embedding model (`v1 -> v2`) changes vector geometry completely: you cannot mix `v1` and `v2` vectors in the same ANN index—you must run a **side-by-side blue/green backfill + atomic alias swap**!',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows how repacking 10M aerial tiles into sharded WebDataset tarballs lifts GPU utilization from 9% to 94% and fixes class-sorted convergence failure.',
        title: 'Fixing 9% GPU Utilization on an Overhead Imagery Segmentation Job',
        input: '10M `256x256` satellite roof tiles (~50 KB each) stored in GCS sorted alphabetically by `city/tile_id.png`, read directly by an 8x A100 training pod.',
        transformation:
          'Dataflow job **globally hashes/shuffles** `(image_bytes, segmentation_mask)` pairs across 2,000 shards (~250 MB each) in **WebDataset `.tar` / TFRecord** format (`gs://ml-shards/train-{0000..1999}.tar`), read via `prefetch` + `num_parallel_reads=16`.',
        output: 'HTTP metadata overhead drops 5,000x, GPU utilization jumps from **9% to 94%**, training time drops from 9 days to 14 hours, and global shuffling stabilizes validation loss!',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives the operational playbook for high-throughput ML datasets and embedding backfills.',
        steps: [
          {
            stepTitle: 'Step 1: Globally Shuffle Before Writing `100–250 MB` Training Shards',
            detail: 'Never write shards ordered by `label` or `country`! Inject `ORDER BY FARM_FINGERPRINT(sample_id)` / Dataflow `GroupByKey(random_shard)` when materializing shards so every shard is an unbiased i.i.d. mini-population.',
          },
          {
            stepTitle: 'Step 2: Co-Locate Storage Region, Disable Unused Checksums & Overlap Compute With I/O',
            detail: 'Ensure GCS bucket region matches GPU training cluster (`us-central1`), enable `prefetch` + `num_parallel_reads` + parallel `map` workers, and stream directly without copying 5 TB to pod local disk first when possible.',
          },
          {
            stepTitle: 'Step 3: Run Dual-Index Blue/Green Embedding Backfills',
            detail: 'Store `(doc_id, content_hash, embedding_model_ver, vector)`. When upgrading to `embed_v2`, compute `v2` into a fresh index (`index_v2`), verify Recall@10 parity, then atomically flip the search alias!',
          },
          {
            stepTitle: 'Step 4: Define Explicit ML Data Pipeline SLOs (Freshness, Completeness, Drift)',
            detail: 'Treat feature/training pipelines like Tier-1 microservices: `<15 min` online lag SLO, `>99.5%` entity coverage SLO, and dead-letter budgets for corrupt samples.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Prepares you for ML Infrastructure / Data Engineering interview questions on GPU I/O bottlenecks, shuffling, and large-scale embedding migrations.',
        clarifyingChecks: [
          'Are we GPU-compute-bound or storage-I/O/CPU-preprocessing-bound (`nvidia-smi` showing <30% GPU util)?',
          'How big is one sample vs total dataset (fits in RAM vs streaming petabytes from GCS/S3)?',
          'Do validation/test shards stay strictly deterministic and isolated across training runs?',
        ],
        baselineToOptimal:
          'Baseline loops over 10M tiny GCS PNGs inside PyTorch `DataLoader`, sorted by class, re-running identical resize transforms each epoch. Optimal packs globally pre-shuffled 200 MB WebDataset/TFRecord/Parquet shards in colocated GCS with async prefetching and deterministic split hashes.',
        commonTraps: [
          'Writing shards sorted by `label` or `timestamp` and trusting a tiny local `shuffle(1000)` buffer -> batches see single-class streaks, collapsing BatchNorm & SGD convergence!',
          'Upgrading embedding models in-place inside a live Vector DB -> `v1` and `v2` vectors live in **different geometric coordinate spaces**, making cosine similarity mathematically meaningless!',
          'Using `RAND()` without a seed for Train/Val/Test split on each pipeline rerun -> validation leaks into training on the next backfill! Always split deterministically via `MOD(ABS(FARM_FINGERPRINT(entity_id)), 100)`!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Curing Small-File GCS/S3 GPU Starvation With Sharded Formats',
        scenarioPrompt:
          'Your PyTorch cluster with 8× A100 GPUs reads **15 million individual `40 KB` image chips** straight from Cloud Storage (`gs://bucket/tiles/*.jpg`) inside `DataLoader`. `nvidia-smi` shows GPUs sitting at **7% utilization** while CPU network threads spin endlessly! What Data Engineering change unlocks ~90%+ GPU utilization?',
        options: [
          'Buy 8 more A100 GPUs.',
          'Repack the 15M tiny files into **globally shuffled `100–250 MB` sequential shards (`WebDataset .tar`, `TFRecord`, or `Parquet` binary columns)** via Dataflow/Spark—turning 15M HTTP metadata round trips into ~4,000 high-throughput sequential streams with async prefetch!',
          'Convert all JPEGs to uncompressed 24-bit BMPs.',
          'Set PyTorch `batch_size = 1`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Cloud object stores (GCS/S3) incur ~10–30ms per-object HTTP `GET` overhead regardless of file size—reading 15M tiny 40 KB blobs starves GPUs via pure request-rate overhead! Packing ~3,000–5,000 samples into sequential 100–250 MB shards amortizes metadata overhead by 4,000x and saturates network throughput.',
          whyOptionsFail: [
            'Adding more GPUs lowers utilization even further (to ~3.5%) because storage I/O is the bottleneck, not GPU FLOPS!',
            'Verified: Sequential ~200 MB shards (`WebDataset`/`TFRecord`/`Parquet`) eliminate small-file GCS I/O starvation.',
            'Uncompressed BMPs inflate network bytes 10x while keeping the exact same 15M HTTP file-open requests.',
            '`batch_size = 1` worsens GPU underutilization drastically.',
          ],
          interviewerFollowUp:
            'Why is targeting **100–250 MB per shard** (rather than one single 600 GB monolithic file) the sweet spot for multi-node distributed GPU training?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'In-Memory Shuffle Buffer Bias on Class-Sorted Shards',
        scenarioPrompt:
          'To fix I/O speed, an engineer writes 500 TFRecord shards in SQL order `ORDER BY label, country` (so Shards `0..249` are 100% negative samples and Shards `250..499` are 100% positive fraud samples!). During training they write `dataset.shuffle(buffer_size=1024)`. Validation accuracy oscillates wildly and BatchNorm collapses! Why did `shuffle(1024)` fail?',
        codeSnippet: `# ETL wrote shards sorted by label:
# shard_000..249 => label=0 (20,000 rows per shard!)
# shard_250..499 => label=1
ds = tf.data.TFRecordDataset(shard_files) # sequential read!
ds = ds.shuffle(buffer_size=1024).batch(256)`,
        codeLanguage: 'python',
        options: [
          '`batch(256)` is incompatible with TFRecord.',
          'Each shard holds 20,000 rows of the SAME label, and `TFRecordDataset(shard_files)` reads shards sequentially—so a `1,024`-row buffer only mixes 1,024 negative rows together, feeding **pure `label=0` batches for 10,000 steps**, then pure `label=1`! Fix it by **globally shuffling rows BEFORE writing shards** (`FARM_FINGERPRINT` hash) AND interleaving multiple shards (`interleave(cycle_length=16)`)!',
          'Set `buffer_size = 1` to shuffle faster.',
          'Increase learning rate 100x.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A small local FIFO shuffle buffer cannot cure globally sorted input! Pre-shuffling globally during Dataflow/BigQuery shard creation guarantees every single shard holds an unbiased mix of classes/geos, and `interleave` mixes concurrent shard streams dynamically.',
          whyOptionsFail: [
            '`batch(256)` works seamlessly on `TFRecordDataset`.',
            'Verified: Global pre-shard shuffle + concurrent `interleave` eliminates class-streak batch bias cleanly.',
            '`buffer_size = 1` disables shuffling completely!',
            'Higher learning rate makes single-class BatchNorm oscillation explode even worse.',
          ],
          interviewerFollowUp:
            'If you must write shards **date-partitioned** (`dt=2026-05-01/...`) for incremental daily retention, how do you still avoid single-day ordering bias during training?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Deterministic Entity-Hashed Train/Val/Test Splits (Avoiding Leakage on Re-runs)',
        scenarioPrompt:
          'A team splits users into Train (80%), Validation (10%), and Test (10%) using `WHERE RAND() < 0.8` inside a daily BigQuery view. Next week they retrain a better architecture and compare against last week’s Test metric—except **`RAND()` assigned different users into Test this week** (leaking last week’s Train users into Test!). How do you guarantee immutable reproducible splits?',
        codeSnippet: `-- Non-deterministic split bug:
SELECT *,
  CASE WHEN RAND() < 0.8 THEN 'train'
       WHEN RAND() < 0.9 THEN 'val'
       ELSE 'test' END AS split
FROM ml.user_samples;`,
        codeLanguage: 'sql',
        options: [
          'Use `CURRENT_TIMESTAMP()` inside `RAND()`.',
          'Replace `RAND()` with a **deterministic hash modulo on the stable entity/group ID** (`MOD(ABS(FARM_FINGERPRINT(CAST(user_id AS STRING))), 100) < 80`)—ensuring the exact same `user_id` ALWAYS lands in the exact same split across every future backfill, and preventing one user’s samples from splitting across Train & Test!',
          'Sort by `user_id` and take the first 80% alphabetically.',
          'Copy the `RAND()` query output once to CSV on someone’s laptop.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Deterministic cryptographic/farmhash modulo (`FARM_FINGERPRINT(user_id) % 100`) guarantees **two** critical invariants simultaneously: 1) every future pipeline rerun puts `user_42` into the exact same bucket (`reproducibility`), and 2) all rows for `user_42` stay together in **either** Train **or** Test (`group-level leakage protection`!).',
          whyOptionsFail: [
            '`RAND()` (especially time-seeded) generates completely new random assignments on every run.',
            'Verified: `MOD(ABS(FARM_FINGERPRINT(entity_id)), 100)` ensures reproducible, entity-grouped splits.',
            'Alphabetical sorting creates bias if `user_id` embeds signup date, region prefix, or legacy tier!',
            'Laptop CSVs break reproducibility and don’t assign newly arriving users consistently.',
          ],
          interviewerFollowUp:
            'When you ALSO want a **salted hash** so two *different* ML projects don’t accidentally assign the same forever-quarantined test users, how do you salt `FARM_FINGERPRINT`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Zero-Downtime Blue/Green Embedding Model Upgrade Backfill',
        scenarioPrompt:
          'Your semantic catalog search stores 20M vectors generated by `embed_model_v1` in a Vector Index. Today you want to upgrade to `embed_model_v2` (much better accuracy, **incompatible vector space**!). An engineer proposes running an in-place `UPSERT` over the live index across 6 hours. Why will live search completely break during those 6 hours, and how do you upgrade cleanly?',
        options: [
          'It works fine—`v1` and `v2` cosine similarities stay comparable.',
          '**Incompatible Embedding Space Collision**: comparing a `v2` query vector against half-`v1`/half-`v2` index vectors returns pure random garbage (and half `v1` index vs `v2` query is worse!). Keep **`index_v1` serving live**, backfill all 20M items into **`index_v2`** offline (with dual-write CDC for new catalog edits), validate Recall@10, then **atomically flip the search router alias (`v1 -> v2`)**!',
          'Average `0.5 * v1 + 0.5 * v2` into the same slot.',
          'Take search offline for 6 hours while truncating and rebuilding.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Different embedding checkpoints (even same `768` dimensions!) have completely unrelated orthogonal bases—mixing `v1` and `v2` vectors in one ANN index destroys retrieval immediately. Blue/Green indexing + dual-write CDC during cutover delivers **100% zero-downtime** upgrades with instant rollback!',
          whyOptionsFail: [
            '`v1` and `v2` vectors are NOT aligned in the same Euclidean/cosine space.',
            'Verified: Blue/Green separate index backfill + CDC dual-write + atomic alias cutover avoids vector-space corruption.',
            'Averaging vectors from different spaces yields meaningless vectors.',
            '6 hours of search downtime is unacceptable for production e-commerce/SaaS.',
          ],
          interviewerFollowUp:
            'Wait: during the 6-hour `index_v2` backfill, 50,000 products change price/title or get deleted—how do you ensure `index_v2` doesn’t launch 6 hours stale?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'CPU Preprocessing Bottleneck Inside GPU Pod (`tf.data` / `DALI` vs Offline Resize)',
        scenarioPrompt:
          'Your sharded WebDataset training job still stalls GPUs at 35% utilization—and `htop` reveals **all 64 host CPU cores pegged at 100%** decoding huge `4000×4000` raw PNG satellite images and resizing them down to `256×256` on every single epoch! What Data Engineering shift cuts GPU cluster cost 2.5x?',
        options: [
          'Double the batch size.',
          'Perform deterministic **heavy decoding, cropping, and resizing to `256×256` ONCE offline in cheap CPU Dataflow/Spark workers** when building training shards (keeping only cheap random flips/jitters online on GPU/DALI), rather than decoding 16-megapixel PNGs 30 epochs in a row!',
          'Slow the GPU clock speed to match the CPU.',
          'Disable `prefetch()`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Why pay for 8× A100 GPUs ($25–$35/hr) sitting idle 65% of the time just waiting for CPUs to resize 16MP PNGs 30 times?! Resizing and normalizing deterministic patches **once** during shard preparation shrinks shard bytes ~50x and frees host CPUs completely!',
          whyOptionsFail: [
            'Larger batches still require the exact same 4000×4000 PNG decodes per image.',
            'Verified: Pre-cropping/resizing once in cheap CPU Dataflow workers removes repeated epoch decode bottlenecks.',
            'Underclocking GPUs keeps wall-clock time terrible.',
            'Disabling prefetch removes CPU-GPU overlap and slows training further.',
          ],
          interviewerFollowUp:
            'When SHOULD you keep a transform **online** per epoch rather than baking it into offline shards (e.g., random augmentation)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Cross-Region Egress Charges During Multi-TB ML Training',
        scenarioPrompt:
          'Your ML team launches a 40-hour distributed PyTorch run on A100 GPUs in **`us-central1`**, reading a **12 TB TFRecord dataset stored in a `us-east1` GCS bucket** across 30 epochs (`360 TB` read!). Next month’s Cloud invoice includes a shocking **$3,000+ cross-region network egress bill**! How do you fix both speed and egress cost?',
        options: [
          'Use `gsutil cp` inside Python every epoch.',
          'Ensure **Training Compute Region == Feature/Shard Storage Bucket Region** (`us-central1` single-region bucket for `us-central1` GPUs) for **$0 intra-region egress**—and if running 30+ epochs on the same dataset, leverage **Cloud Storage Anywhere Cache (zonal NVMe read cache)** or local NVMe SSD caching!',
          'Compress floats with gzip level 9 so CPU stalls instead.',
          'Split the bucket into multi-region `US` without colocation.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Reading 360 TB across regions (`us-east1` -> `us-central1`) incurs cross-region network egress fees AND adds inter-region latency! Colocating compute + single-region GCS bucket (`us-central1` <-> `us-central1`) drops egress to **$0**, and zonal caching (**GCS Anywhere Cache** / local NVMe) eliminates repeated remote reads across epochs.',
          whyOptionsFail: [
            '`gsutil cp` from `us-east1` to `us-central1` still pays the exact same cross-region egress fee!',
            'Verified: Regional colocation (`$0` egress) + Anywhere Cache / local NVMe stops multi-epoch egress waste.',
            'Level-9 gzip crushes CPU speed while barely shrinking dense float/JPEG bytes.',
            'Multi-region buckets still incur egress/latency if compute isn’t matched to a colocated regional copy or cache.',
          ],
          interviewerFollowUp:
            'Wait: why can **local NVMe scratch disk caching** fail silently in **multi-node spot/preemptible GPU clusters** unless handled carefully?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Handling Variable-Size / Skewed Audio & Document Lengths in Shards',
        scenarioPrompt:
          'You pack 2M audio transcripts (`5s` to `45m` long) into Parquet shards and train a Transformer with PyTorch `DataLoader`. Each batch pads every sample up to the longest audio file in that batch—so **1 long 45-minute sample forces 31 short 10-second samples in the same batch to pad 99% zeros**, wasting **95% of GPU FLOPS**! What pipeline technique solves padding waste?',
        options: [
          'Truncate every audio clip to 5 seconds.',
          'Use **Length-Bucketed Batching (Bucketing by Sequence Length)**—either sorting/bucketing inside a local window before batching or grouping similar-length samples into bounded **token-count dynamic batches**—while still shuffling batch order globally!',
          'Pad the entire 2M dataset up to 45 minutes in Parquet.',
          'Set `batch_size = 1` globally.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Dynamic **Length Bucketing** (e.g., `tf.data.experimental.bucket_by_sequence_length` or PyTorch `BucketSampler`) pairs short 10s clips together and long 40m clips together (reducing batch size proportionally to keep constant total tokens per batch)—cutting wasted pad compute by **5–10x** while shuffling *batches* cleanly!',
          whyOptionsFail: [
            'Truncating 45-minute clips to 5 seconds destroys 98% of the audio data.',
            'Verified: Length-bucketed dynamic batching slashes padding waste without losing global batch randomness.',
            'Pre-padding 2M rows to 45 minutes blows storage AND GPU FLOPS by 20x.',
            '`batch_size = 1` destroys matrix-multiplication parallelism on Tensor Cores.',
          ],
          interviewerFollowUp:
            'Why must you still **shuffle the order of length-bucketed batches** so the model doesn’t train on only short sequences first and long sequences last?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Idempotent Dead-Lettering for Corrupt Binary Samples in Dataflow',
        scenarioPrompt:
          'A Dataflow pipeline converts 8M user-uploaded photos into TFRecord shards. Photo #4,129,881 is a truncated 0-byte corrupted JPEG that throws `PIL.UnidentifiedImageError`, causing Dataflow to **retry the 100-item bundle 4 times and fail the entire 6-hour job**! How do you harden ML ETL pipelines cleanly?',
        options: [
          'Catch `Exception` and write an empty black image tagged `"dog"` into TFRecord.',
          'Wrap per-record decode/validation in a **structured Try/Except Dead-Letter Pattern (`TaggedOutput`)**: route corrupt records with error metadata (`uri`, `exception`) to a **BigQuery/GCS Dead-Letter table**, track `corrupt_pct` against an SLO gate (`fail ONLY if > 0.5%`), and let clean records finish!',
          'Disable Dataflow retries completely.',
          'Delete the raw photo bucket and restart.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'One poison-pill corrupt image out of 8 million should NEVER abort a 6-hour pipeline—nor should it silently pollute training with mislabeled blank black tensors! Dead-letter side-outputs preserve pipeline momentum while an explicit failure-rate budget (`> 0.5%` trips pager/fails job) catches systemic decoder bugs!',
          whyOptionsFail: [
            'Injecting black images with real labels poisons model training silently!',
            'Verified: Dead-letter side-outputs + percentage failure threshold isolate poison pills cleanly.',
            'Disabling retries breaks resilience against transient GCS 503 network blips.',
            'Deleting raw source photos causes catastrophic data loss.',
          ],
          interviewerFollowUp:
            'Why is tracking a **corrupt-rate threshold (`> 0.5%`)** crucial so a broken JPEG library upgrade doesn’t silently send 100% of 8M photos to the DLQ?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Multi-Worker Shard Assignment Bug (`Duplicate / Missing Shards in DDP`)',
        scenarioPrompt:
          'You train with **4× multi-GPU DDP workers** reading `100` TFRecord shards. After inspecting logs, you discover every GPU worker is reading **all 100 shards independently** (4x redundant compute, identical gradients on 4x effective batch!), OR when switching to `10` shards across `16` GPUs, `6` GPUs hang forever at `barrier()`! What caused both bugs?',
        options: [
          'TFRecord only runs on 1 GPU.',
          '1) Missing **worker sharding (`ds.shard(num_shards=world_size, index=rank)`)** makes every DDP rank read all 100% of shards; 2) having **fewer shards (`10`) than workers (`16`)** leaves 6 workers with 0 batches so `all_reduce` deadlocks! Always verify `num_shards >= num_workers` (ideally an exact multiple, e.g., `100s–1000s` of shards) and shard deterministically per rank (or shard *records* after interleaving)!',
          'Set `drop_remainder=False` on worker 0 only.',
          'Multiply learning rate by `16` and ignore deadlocks.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Distributed Data Parallel (`DDP`) requires every rank to receive **disjoint** slices of data AND execute the **exact same number of optimizer steps** per epoch—if `10` shards are split at file-level across `16` workers, 6 workers get empty datasets and deadlock `NCCL all_reduce`! Creating plenty of uniform shards (`>= 10 * max_workers`) + record-level rank sharding prevents hangs cleanly.',
          whyOptionsFail: [
            'TFRecord powers massive multi-thousand-TPU/GPU distributed training jobs daily.',
            'Verified: Plenty of uniform shards + explicit per-rank sharding + even step balancing avoids both duplication and DDP `all_reduce` hangs.',
            'Asymmetric `drop_remainder` causes step-count mismatch deadlocks.',
            'Deadlocked `NCCL` workers freeze completely; learning rate doesn’t unblock them.',
          ],
          interviewerFollowUp:
            'Why is **file-level sharding** dangerous if one shard happens to have `1,000` rows and another has `1,050` rows during `NCCL all_reduce`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Lineage & Reproducibility Binding (`Dataset Snapshot ID` <-> `Model Artifact`)',
        scenarioPrompt:
          'Three months ago, `ranker_v12` achieved record revenue. Today a compliance/ML audit asks: *"Rebuild `ranker_v12` from scratch and explain why it predicted X."* Unfortunately, the training query ran `SELECT * FROM prod.live_features` (which has since mutated with 90 days of backfills and deletes!). How do mature ML Data Platforms make training datasets **100% immutable and reproducible**?',
        options: [
          'Save only the Python training script `train.py` in Git.',
          'Materialize every training run’s exact joined dataset as an **immutable snapshot/artifact (`gs://ml-snapshots/ranker_v12/20260301` or Iceberg/Delta Snapshot ID / BigQuery Table Snapshot)** and log its exact URI + SHA-256 manifest + git commit inside **Vertex AI Metadata / MLflow**!',
          'Use `BigQuery FOR SYSTEM_TIME AS OF`—knowing it lasts forever.',
          'Screenshot the SQL query in Confluence.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Git commits alone cannot reproduce a model if the underlying warehouse mutated! (And BigQuery Time Travel expires after **7 days** by default!) Snapshotting immutable versioned Parquet/TFRecord/Iceberg/BigQuery Table Snapshots and linking that Dataset Artifact URI in Model Metadata guarantees bit-for-bit reproducibility years later.',
          whyOptionsFail: [
            '`train.py` against a mutable `prod.live_features` yields completely different training data 90 days later.',
            'Verified: Immutable dataset snapshots + Metadata lineage linking guarantee true reproducibility.',
            'BigQuery Time Travel (`FOR SYSTEM_TIME AS OF`) defaults to only **7 days**, NOT 3+ months!',
            'Screenshots don’t preserve 500M mutated historical rows.',
          ],
          interviewerFollowUp:
            'How do **Iceberg Snapshots** or **BigQuery Table Snapshots** avoid duplicating 10 TB of physical storage on disk while still keeping old training snapshots immutable?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'BigQuery Storage Read API vs Standard SQL `to_dataframe()` Bottleneck',
        scenarioPrompt:
          'Your PyTorch training prep script pulls 80M feature rows (`45 GB`) from BigQuery using `client.query(sql).to_dataframe()`. It takes **52 minutes** on a single core and crashes at 40 GB RAM! Which BigQuery Python pattern loads 80M rows **10–20x faster** across parallel streams or straight to Parquet shards?',
        options: [
          'Use `LIMIT` + `OFFSET` in a Python `for` loop across 800 pages.',
          'Never funnel 45 GB through single-node `to_dataframe()`: either run **`EXPORT DATA OPTIONS(format="PARQUET", ...)` directly from BigQuery distributed workers to GCS** (fastest & $0 extra driver RAM!), OR stream via the **BigQuery Storage Read API (`Arrow` parallel streams)**!',
          'Fetch 1 row at a time via REST JSON.',
          'Convert the table to CSV in BigQuery UI and download via Chrome.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Standard `query().to_dataframe()` serializes paginated JSON/REST pages sequentially through the client’s single Python process! `EXPORT DATA` leverages thousands of BigQuery slots in parallel straight to sharded GCS Parquet in ~30 seconds—or **Storage Read API** opens multiple parallel gRPC Arrow streams without REST bottlenecks.',
          whyOptionsFail: [
            '`OFFSET` rescans and sorts previous rows repeatedly (`O(N^2)` cost and timeout disaster!).',
            'Verified: `EXPORT DATA` to GCS Parquet or BigQuery Storage Read API (Arrow streams) scales 10–20x faster.',
            '80M REST calls would take days.',
            'BigQuery UI browser export caps out long before 45 GB.',
          ],
          interviewerFollowUp:
            'When does **BigQuery `EXPORT DATA` to Parquet** outperform even the **Storage Read API** for multi-node Ray / PyTorch training?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Rate-Limiting & Resumable Checkpointing in 50M-Row Embedding Backfills',
        scenarioPrompt:
          'You run a Spark/Dataflow job calling an external Embedding API (`max 3,000 RPM`) to embed 15M catalog items. Without throttling, workers burst 40,000 RPM, get `429 Rate Limit` errors, exhaust retries, and lose **4 hours of completed embeddings** because results are only saved at the end of the job! How should batch embedding pipelines be built?',
        options: [
          'Disable error logging so `429` goes unnoticed.',
          '1) **Pack micro-batches** (e.g., 100 texts per API call) + **token-bucket rate limiting + jittered exponential backoff** on `429`; 2) **Persist incremental checkpoints (`doc_id, sha256, vector`) every partition/window** to Parquet/BigQuery and left-anti-join already-embedded `sha256` rows on resume!',
          'Run on 1 single thread with `time.sleep(1)` (~173 days total).',
          'Re-embed all 15M from scratch on every failure.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Large embedding backfills are long-running expensive API jobs! Micro-batching maximizes RPM efficiency, exponential backoff absorbs transient `429` quotas gracefully, and **incremental Parquet/BigQuery checkpointing + `LEFT ANTI JOIN` resumability** means a crash at 82% resumes at 82% rather than throwing away 4 hours of API spend!',
          whyOptionsFail: [
            'Ignoring `429` drops millions of items silently.',
            'Verified: Micro-batching + backoff + incremental `sha256` checkpoints make multi-million embedding backfills cheap and resumable.',
            '1 single thread at 1 req/sec wastes huge batch throughput (~173 days for 15M singletons!).',
            'Re-embedding from scratch burns 2x–5x API budget on every transient blip.',
          ],
          interviewerFollowUp:
            'How do **Vertex AI Batch Prediction Jobs** eliminate manual `429` rate-limiting logic entirely for Gemini / `text-embedding` backfills?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Feature Pipeline SLOs vs Engineering Metrics (Error Budget Thinking)',
        scenarioPrompt:
          'Data Engineering claims their feature pipeline has **99.99% Airflow DAG success**—yet the ML team complains predictions break every Monday because fresh weekend events arrive 6 hours late (failing inference freshness!). Why did Airflow DAG success mislead everyone, and what **3 true Feature Pipeline SLOs** should Data Engineering own?',
        options: [
          'Add 5 more retries to the Airflow DAG.',
          'Airflow task exit `0` only checks that code ran—NOT data quality! Define consumer-facing Feature SLOs: 1) **Freshness SLO** (`p99 Online Store event-to-serve lag <= 15m` / batch cut-off `< 06:00 UTC`), 2) **Completeness/Coverage SLO** (`>= 99.5% active entities non-null`), and 3) **Validity/Drift SLO** (`schema + null + PSI gates`)!',
          'Measure only Kubernetes pod uptime.',
          'Promise 100.000% zero latency forever.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Infrastructure uptime (`exit 0`, pod up) is meaningless to ML models if the data inside is 6 hours stale or empty! Data SLOs must measure what the **consuming model experiences**: Freshness lag, Entity Completeness, and Statistical Validity—backed by clear Error Budgets.',
          whyOptionsFail: [
            'Retries don’t fix late upstream data arrival or measure freshness lag.',
            'Verified: Consumer-facing Freshness, Completeness, and Validity SLOs align Data Engineering directly with model health.',
            'Pod uptime stays 100% even when stale data sits inside Bigtable.',
            '100% SLOs are impossible in distributed systems and prevent healthy error-budget velocity.',
          ],
          interviewerFollowUp:
            'If your Feature Pipeline burns through its monthly **Freshness Error Budget** in Week 2, what concrete engineering action follows?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Ray Data / Spark Memory OOM on Nested Image/Embedding Columns in Parquet',
        scenarioPrompt:
          'You store `(tile_id, metadata_json, 256x256_rgb_bytes)` in Parquet with default **`128 MB` row-group size** or default **Parquet batch read = `65,536` rows**. When Ray Data / PyArrow reads one batch of `65,536` uncompressed 200 KB image tensors (`13 GB` in one chunk!), workers OOM immediately! What Parquet tuning fixes image/embedding tensor storage?',
        options: [
          'Increase Parquet row-group size to `2 GB`.',
          'Keep Parquet **row-group byte size smaller (`16–32 MB`)** and set an explicit **small `batch_size` (`64`–`256` rows)** in your Arrow/Ray reader (or keep large raw binary payloads in **Lance / WebDataset** with lightweight metadata index in Parquet)!',
          'Store `256x256` pixels as 196,608 separate float columns.',
          'Disable swap memory.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Parquet was designed for narrow tabular scalars (~100 bytes/row), NOT ~200 KB binary images/tensors per row! Default `65,536`-row Arrow batches explode RAM to tens of gigabytes per worker. Tuning smaller byte-bounded row groups + small streaming read batches (or purpose-built **Lance / WebDataset** multimodal formats) keeps worker memory flat!',
          whyOptionsFail: [
            '`2 GB` row groups blow OOM even faster because Parquet decompresses column chunks per row group.',
            'Verified: Smaller row groups + bounded Arrow read batches (or Lance/WebDataset) prevent multimodal Parquet OOMs.',
            '196,608 Parquet columns crush schema metadata and query planning completely!',
            'Disabling swap won’t shrink a 13 GB Arrow batch.',
          ],
          interviewerFollowUp:
            'Why is **Lance (`LanceDB` / Lance columnar format)** specifically gaining traction over Parquet for multimodal ML datasets with random row access + vectors?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Feature Backfill Compute Isolation (`Priority` vs Live Prod Queues)',
        scenarioPrompt:
          'A data scientist launches a **12-month historical feature backfill** on the shared Spark/BigQuery slot pool at 10:00 AM Tuesday. It consumes 100% of slots, starving real-time production **Feature Store freshness pipelines** and causing live model features to breach SLOs! What cloud resource governance prevents backfill starvation?',
        options: [
          'Forbid all historical backfills forever.',
          'Isolate workloads across **dedicated BigQuery Reservations / Spark YARN/K8s Queues** (`prod_tier1_features` guaranteed baseline capacity vs `backfill_batch` using **`BATCH` priority / preemptible / burstable idle slots only**) with concurrency caps!',
          'Run backfills only inside the live microservice pod.',
          'Delete production SLO alerts.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Ad-hoc multi-terabyte backfills and real-time Tier-1 serving syncs should NEVER fight over one shared unprioritized compute pool! BigQuery Slot Reservations (dedicated Prod reservation + separate Batch/Backfill reservation using idle slots) guarantee zero live SLA impact.',
          whyOptionsFail: [
            'ML teams legitimately need historical backfills when engineering new features.',
            'Verified: Separate compute reservations/queues (`Prod` guaranteed vs `Backfill` batch/idle) protect Tier-1 SLAs.',
            'Microservice pods will OOM immediately trying to crunch 12 months of history.',
            'Deleting alerts hides outages rather than fixing them.',
          ],
          interviewerFollowUp:
            'In **BigQuery Enterprise Edition**, how does **slot autoscaling + idle slot sharing** let Prod borrow spare slots while ensuring Backfill yields instantaneously when Prod spikes?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Preventing Target Leakage in Pre-Computed User Embeddings',
        scenarioPrompt:
          'Team A trains a general-purpose `user_embedding_v1` over ALL 2025 behavioral events (`clicks`, `purchases`, **`chargebacks`**, `support_refunds`) and writes it into the Feature Store dated `2026-01-01`. Team B now uses `user_embedding_v1` to evaluate a **2025 historical backtest** (`2025-06-01` transactions) of a fraud classifier! Why does Team B get fake 0.99 AUC?',
        options: [
          'General-purpose embeddings always give 0.99 AUC.',
          '**Embedding Temporal Leakage**: `user_embedding_v1` was trained/computed using **all of late-2025 future clicks, chargebacks, and refunds**—evaluating it on `2025-06-01` leaks 6 months of future outcomes straight into the embedding vector! Embeddings used as historical features MUST be **periodically snapshotted point-in-time** (e.g., `emb_2025_05_31` only sees data `< 2025-06-01`)!',
          '768 dimensions are too large for fraud.',
          'Switch from cosine to dot product.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Pre-trained entity embeddings are just compressed histories! If `user_embedding` compresses events up through Dec 31, joining it onto a June 1 label row leaks 7 months of future fraud/chargebacks! Either compute **strictly causal sliding-window embeddings** snapshotted monthly (`ASOF`), or restrict offline evaluation strictly to dates **after** the embedding training cutoff!',
          whyOptionsFail: [
            '0.99 AUC on a fraud model using an un-dated future embedding is pure future leakage.',
            'Verified: Point-in-time snapshotted embeddings (trained strictly prior to `prediction_ts`) prevent temporal embedding leakage.',
            'Dimension count isn’t the bug; temporal causality is.',
            'Cosine vs dot product doesn’t cure future leakage baked inside the vector.',
          ],
          interviewerFollowUp:
            'Even when you evaluate strictly **after** `2026-01-01`, what **distribution skew** occurs if a user’s embedding is static from Jan 1 vs updated weekly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Parquet Predicate Pushdown & Column Projection During ML Training',
        scenarioPrompt:
          'Your tabular Parquet Feature Table has **350 columns (`2 TB`)**, yet your new baseline churn model only needs **18 columns** for the `US` market (`5%` of rows). Reading via pandas `pd.read_parquet("gs://features/")` takes 45 minutes and OOMs! How do you cut read I/O by **>95%** in one API pattern?',
        options: [
          'Convert Parquet to CSV first.',
          'Use **Column Projection (`columns=selected_18_cols`)** AND **Partition / Row-Group Predicate Pushdown (`filters=[("country", "=", "US")]`)** via PyArrow / DuckDB / Polars lazy scan—skipping 332 unused columns and 95% of non-US row groups at storage scan time!',
          'Read all 350 columns and call `df = df[selected_18_cols]` afterward.',
          'Increase pandas version.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Because Parquet stores each column contiguously in columnar chunks with min/max Zone Maps per Row Group, passing `columns=` + `filters=` skips reading 332 column chunks and non-matching partitions/row groups entirely over the network—turning 2 TB of I/O into ~5 GB!',
          whyOptionsFail: [
            'CSV loses columnar projection completely and bloats file size 5x.',
            'Verified: Storage-level `columns=` projection + `filters=` predicate pushdown slashes ML training read I/O >95%.',
            'Filtering in pandas *after* `read_parquet()` still downloads and allocates all 2 TB into memory first!',
            'Pandas version doesn’t invent missing column/predicate parameters.',
          ],
          interviewerFollowUp:
            'Why does **sorting Parquet files by `(country, feature_date)` before writing** dramatically boost `filters=[("country", "=", "US")]` row-group skipping even inside non-partitioned files?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Avoiding Image Augmentation / Label Mismatch Bugs in Shards',
        scenarioPrompt:
          'In an overhead aerial building-footprint segmentation pipeline, raw image tiles (`RGB`) and pixel masks (`building_mask`) are stored in **separate parallel files** (`images/shard_01.tfrecord` and `masks/shard_01.tfrecord`). Someone adds `ds_img.shuffle(1000)` before `tf.data.Dataset.zip((ds_img, ds_mask))`. Predict the disaster!',
        options: [
          'Training converges faster due to stronger regularization.',
          '**Cross-Sample Image/Mask Misalignment**: shuffling `ds_img` independently before `zip()` pairs Photo #42 (a forest) with Mask #19 (Manhattan skyscrapers!), feeding completely scrambled pixel ground truth! Always **bundle `(image, mask)` inside the SAME serialized Example/Tar record** BEFORE any shuffling!',
          '`tf.data.Dataset.zip` automatically re-matches by filename.',
          'Masks automatically resize to match shuffled images.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Never rely on parallel unkeyed streams staying aligned across shuffles, filters, or dead-letter drops! Co-locating `image_bytes` + `mask_bytes` + `sample_id` inside one atomic TFRecord `Example` (or matching filenames inside one WebDataset `.tar` sample group) makes image-label desync mathematically impossible.',
          whyOptionsFail: [
            'Training on random skyscraper masks over forest photos teaches total nonsense!',
            'Verified: Store `(image, mask, label)` atomically in the same record BEFORE shuffling.',
            '`zip()` pairs strictly by stream position, never inspecting filenames.',
            'Shape stays identical—it’s the wrong building locations!',
          ],
          interviewerFollowUp:
            'During **online random horizontal flip / rotation**, why must the **exact same random seed / transform** execute jointly on `(image, mask)`?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Idempotent Feature Ingestion From Late-Arriving Streaming Mobile Logs',
        scenarioPrompt:
          'A ride-share mobile app caches telemetry offline in subway tunnels and uploads bursts up to **4 hours late**. Your Dataflow streaming pipeline aggregates `15-minute` driver-speed features using a fixed window with **0 allowed lateness**, dropping all tunnel bursts—so training offline batch (which sees them later!) disagrees systematically with online streaming! How do you align them?',
        options: [
          'Ban drivers from driving through tunnels.',
          'Configure explicit **Allowed Lateness (`withAllowedLateness(Duration.standardHours(4))`)** emitting late updates to the **Offline Feature Store** (via `ASOF` update or accumulation mode) AND explicitly modeling **arrival-delay awareness / using batch reconciliation** so training doesn’t assume unreachable zero-lag online signals!',
          'Use `processing_time` windows everywhere in both Spark batch and Dataflow.',
          'Fill missing tunnel windows with `speed = 999`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'If offline training relies on late-uploaded tunnel events that *never existed* at real-time scoring (`t0`), you create silent **Online/Offline Arrival-Delay Skew**! You must either align online/offline windows with explicit allowed-lateness + timestamped corrections OR capture **exact `observed_at_t0`** state (`Log-and-Wait`) so training reflects true live observability!',
          whyOptionsFail: [
            'Drivers cannot skip tunnels.',
            'Verified: Align allowed lateness + timestamped corrections (or log live observable state) to eliminate arrival-delay skew.',
            'Using processing time during historical batch backfills breaks historical alignment.',
            'Bogus `999` speed spikes corrupt velocity models.',
          ],
          interviewerFollowUp:
            'Why is training a real-time ETA model on **retroactively repaired** `100%-complete` offline speeds actually a **subtle leakage bug** if live scoring during rush hour only ever sees 85% of delayed signals?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Feature Store Vector Storage Type Selection (`float32` vs `float64` / `int8`)',
        scenarioPrompt:
          'You store **50 million 1536-dimensional embeddings** in BigQuery + Vertex Vector Online Store. Storing raw `float64` consumes ~**614 GB RAM**, costing a fortune in Online Serving memory nodes. Switching storage precision to **`float32`** (or scalar `int8` quantization) cuts RAM 50%–75%. How much retrieval Recall@10 accuracy do embeddings typically lose going `float64 -> float32`?',
        options: [
          'Catastrophic ~40% Recall loss—never use `float32`.',
          'Virtually **zero (~0.00%) accuracy loss**—modern neural embeddings are trained in `fp16`/`bf16` anyway, making `float64` pure wasted precision that doubles RAM, network, and disk cost!',
          'Embeddings cannot be stored as `float32` in Parquet.',
          '`float32` cuts vector length from 1536 down to 768.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Neural networks train in `bf16`/`fp16` and generate embeddings with ~3–4 digits of meaningful signal—storing 64-bit IEEE doubles wastes 2x Online Store RAM and 2x Parquet disk for zero retrieval gain (`float32` or calibrated `int8` scalar quantization preserves >99% Recall@10 at 2x–4x lower serving memory!).',
          whyOptionsFail: [
            '`float32` preserves full neural embedding accuracy with essentially zero Recall drop.',
            'Verified: `float32` (and benchmarked `int8`/binary quantization) slashes storage/RAM 2x–4x safely.',
            'Parquet and Arrow support `float32` natively.',
            'Data type width changes bytes per coordinate (8B -> 4B), NOT the number of dimensions (1536).',
          ],
          interviewerFollowUp:
            'When benchmarking **`int8` scalar quantization** vs `float32`, what optional **two-stage rescoring** trick recovers almost 100% of `float32` accuracy while still holding only `int8` in RAM?',
        },
      },
    ],
  }),
];
