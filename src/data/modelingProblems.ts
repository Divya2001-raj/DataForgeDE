import { Difficulty, Problem, RubricItem, SourceTag } from './types';

const DEFAULT_MODELING_RUBRIC: RubricItem[] = [
  { id: 'grain', label: 'Explicit fact table grain declared', weight: 25, description: 'States exactly what one row represents in the fact table.' },
  { id: 'keys', label: 'Surrogate & natural keys separated', weight: 20, description: 'Uses surrogate keys for DW joins and retains business natural keys.' },
  { id: 'scd', label: 'Historical tracking (SCD Type 1/2/3)', weight: 20, description: 'Handles attribute changes over time with valid_from, valid_to, is_current.' },
  { id: 'perf', label: 'Partitioning, clustering & cost strategy', weight: 20, description: 'Specifies date partitioning and high-cardinality clustering keys.' },
  { id: 'edge', label: 'Late data, NULL & degenerate dimensions', weight: 15, description: 'Addresses unknown member rows (-1), late-arriving dims, and multi-valued dims.' },
];

interface ModelSeed {
  num: number;
  title: string;
  difficulty: Difficulty;
  topic: string;
  companies: string[];
  sourceTag: SourceTag;
  prompt: string;
  starterDdl: string;
  solutionDdl: string;
  editorial: string;
}

const MODEL_SEEDS: ModelSeed[] = [
  {
    num: 1, title: 'E-Commerce Order & Line-Item Star Schema', difficulty: 'Easy', topic: 'Star Schema', companies: ['Amazon', 'Walmart'], sourceTag: 'Candidate-Reported',
    prompt: 'Design a dimensional model supporting revenue by product, customer tier, region, and promo code, plus basket-level metrics.',
    starterDdl: '-- Declare grain first:\n-- fct_order_items: 1 row per ...\n\nCREATE TABLE fct_order_items (\n  \n);\n',
    solutionDdl: 'CREATE TABLE fct_order_items (\n  order_item_sk BIGINT PRIMARY KEY,\n  order_id VARCHAR NOT NULL, -- degenerate dim\n  date_sk INT NOT NULL,\n  customer_sk BIGINT NOT NULL,\n  product_sk BIGINT NOT NULL,\n  promo_sk BIGINT NOT NULL DEFAULT -1,\n  quantity INT,\n  unit_price DECIMAL(12,2),\n  discount_amt DECIMAL(12,2),\n  net_revenue DECIMAL(12,2)\n);',
    editorial: 'Keep the fact grain at the lowest atomic level (order line item) so both product and order-header analytics roll up accurately.',
  },
  {
    num: 2, title: 'SCD Type 2 Customer Profile Dimension', difficulty: 'Medium', topic: 'SCD Type 2', companies: ['Google', 'JPMorgan', 'Deloitte'], sourceTag: 'Candidate-Reported',
    prompt: 'Track customer tier, address, and credit segment historically so historical revenue reports reflect the tier active at transaction time.',
    starterDdl: '-- dim_customer_scd2\nCREATE TABLE dim_customer (\n  \n);\n',
    solutionDdl: 'CREATE TABLE dim_customer (\n  customer_sk BIGINT PRIMARY KEY,\n  customer_id VARCHAR NOT NULL,\n  tier VARCHAR(20),\n  country VARCHAR(40),\n  credit_segment VARCHAR(20),\n  row_hash CHAR(64),\n  valid_from TIMESTAMP NOT NULL,\n  valid_to TIMESTAMP NOT NULL,\n  is_current BOOLEAN NOT NULL\n);',
    editorial: 'Store non-overlapping half-open intervals [valid_from, valid_to) with 9999-12-31 for current rows and a row_hash for fast change detection.',
  },
  {
    num: 3, title: 'Ride-Sharing Trips Fact & Driver Availability', difficulty: 'Medium', topic: 'Accumulating Snapshot', companies: ['Google', 'Amazon'], sourceTag: 'Candidate-Reported',
    prompt: 'Model ride requests through driver match, pickup, drop-off, cancellation, and dynamic surge pricing.',
    starterDdl: '-- fct_trips (accumulating snapshot vs transaction)\n',
    solutionDdl: 'CREATE TABLE fct_trips (\n  trip_id VARCHAR PRIMARY KEY,\n  rider_sk BIGINT,\n  driver_sk BIGINT,\n  city_sk INT,\n  requested_ts TIMESTAMP,\n  matched_ts TIMESTAMP,\n  pickup_ts TIMESTAMP,\n  dropoff_ts TIMESTAMP,\n  distance_km DECIMAL(8,2),\n  surge_multiplier DECIMAL(4,2),\n  fare_amt DECIMAL(10,2),\n  status VARCHAR(30)\n);',
    editorial: 'Accumulating snapshot facts capture multi-milestone lifecycle timestamps so wait-time and match-latency SLAs are single-row math.',
  },
  {
    num: 4, title: 'Banking Double-Entry Ledger Warehouse', difficulty: 'Hard', topic: 'Financial Modeling', companies: ['Goldman Sachs', 'JPMorgan'], sourceTag: 'Candidate-Reported',
    prompt: 'Design an immutable audit-grade retail banking ledger supporting balance-as-of-date reconstruction and AML review.',
    starterDdl: '-- Immutable double-entry ledger + daily periodic snapshot\n',
    solutionDdl: 'CREATE TABLE fct_ledger_entries (\n  entry_id BIGINT PRIMARY KEY,\n  txn_group_id VARCHAR NOT NULL,\n  account_sk BIGINT NOT NULL,\n  entry_type CHAR(2) NOT NULL, -- DR / CR\n  amount DECIMAL(18,4) NOT NULL,\n  currency CHAR(3) NOT NULL,\n  posted_ts TIMESTAMP NOT NULL\n);\n\nCREATE TABLE fct_account_daily_balance (\n  snapshot_date DATE,\n  account_sk BIGINT,\n  opening_balance DECIMAL(18,4),\n  closing_balance DECIMAL(18,4),\n  PRIMARY KEY (snapshot_date, account_sk)\n);',
    editorial: 'Never update ledger rows in place; store immutable debit/credit pairs plus a daily periodic snapshot for fast point-in-time queries.',
  },
  {
    num: 5, title: 'Retail Store Inventory Periodic Snapshot', difficulty: 'Easy', topic: 'Periodic Snapshot', companies: ['Walmart', 'NielsenIQ'], sourceTag: 'Common Pattern',
    prompt: 'Model daily store-by-SKU inventory levels, stockouts, days-of-supply, and shrinkage.',
    starterDdl: '-- fct_inventory_daily\n',
    solutionDdl: 'CREATE TABLE fct_inventory_daily (\n  date_sk INT,\n  store_sk INT,\n  product_sk INT,\n  on_hand_qty INT,\n  on_order_qty INT,\n  reorder_level INT,\n  is_stockout BOOLEAN,\n  PRIMARY KEY (date_sk, store_sk, product_sk)\n);',
    editorial: 'Note that on_hand_qty is semi-additive: sum across stores/SKUs, NEVER sum across dates.',
  },
  {
    num: 6, title: 'SaaS Subscription MRR & Churn Model', difficulty: 'Medium', topic: 'Subscriptions', companies: ['Microsoft', 'Deloitte'], sourceTag: 'Candidate-Reported',
    prompt: 'Support new MRR, expansion, contraction, churn, and net dollar retention across monthly plans and annual prepays.',
    starterDdl: '-- fct_mrr_monthly\n',
    solutionDdl: 'CREATE TABLE fct_mrr_monthly (\n  month_start DATE,\n  account_sk BIGINT,\n  plan_sk INT,\n  mrr_amount DECIMAL(12,2),\n  mrr_movement_type VARCHAR(20), -- new, expansion, contraction, churn\n  prev_mrr DECIMAL(12,2),\n  delta_mrr DECIMAL(12,2)\n);',
    editorial: 'Decomposing MRR movement explicitly into tagged waterfall rows prevents fragile BI-layer calculations.',
  },
  {
    num: 7, title: 'Clickstream Funnel & Attribution Model', difficulty: 'Medium', topic: 'Event Modeling', companies: ['Google', 'Amazon'], sourceTag: 'Common Pattern',
    prompt: 'Model raw page views, sessions, campaign touches, and purchases to support first-touch and last-touch attribution.',
    starterDdl: '-- fct_sessions + bridge_session_campaigns\n',
    solutionDdl: 'CREATE TABLE fct_sessions (\n  session_id VARCHAR PRIMARY KEY,\n  user_sk BIGINT,\n  channel_sk INT,\n  session_start_ts TIMESTAMP,\n  duration_sec INT,\n  converted BOOLEAN,\n  order_revenue DECIMAL(12,2)\n);',
    editorial: 'Keep raw click events in a lakehouse bronze/silver table while serving session-level aggregates from a gold star schema.',
  },
  {
    num: 8, title: 'Multi-Currency Global Sales Fact', difficulty: 'Medium', topic: 'Conformed Dimensions', companies: ['Goldman Sachs', 'EY', 'NielsenIQ'], sourceTag: 'Common Pattern',
    prompt: 'Store local-currency sales and enable exact historical FX conversion to USD and EUR reporting currencies.',
    starterDdl: '-- fct_global_sales + dim_fx_rate\n',
    solutionDdl: 'CREATE TABLE fct_global_sales (\n  sale_id BIGINT PRIMARY KEY,\n  date_sk INT,\n  local_currency CHAR(3),\n  local_amount DECIMAL(14,2),\n  usd_amount_at_sale DECIMAL(14,2)\n);',
    editorial: 'Persist both local currency and transaction-date USD conversion to preserve historical financial close reproducibility.',
  },
  {
    num: 9, title: 'Healthcare Claims & Diagnosis Bridge Table', difficulty: 'Hard', topic: 'Bridge Tables', companies: ['Deloitte', 'EPAM', 'Accenture'], sourceTag: 'Candidate-Reported',
    prompt: 'Handle many-to-many relationships where a single medical claim links to 1–10 ICD-10 diagnosis codes without double-counting claim dollars.',
    starterDdl: '-- fct_claims + bridge_claim_diagnosis\n',
    solutionDdl: 'CREATE TABLE bridge_claim_diagnosis (\n  diagnosis_group_sk BIGINT,\n  diagnosis_sk BIGINT,\n  weight_factor DECIMAL(6,4),\n  is_primary BOOLEAN\n);',
    editorial: 'Bridge tables with explicit is_primary flags and weighting factors eliminate join fan-out on financial totals.',
  },
  {
    num: 10, title: 'Data Vault 2.0 Core Entities for Enterprise ERP', difficulty: 'Hard', topic: 'Data Vault 2.0', companies: ['EY', 'Deloitte', 'Accenture'], sourceTag: 'Candidate-Reported',
    prompt: 'Model Customer, Order, and Product from 3 regional ERPs with auditable lineage using Hubs, Links, and Satellites.',
    starterDdl: '-- hub_customer, hub_order, lnk_customer_order, sat_customer_details\n',
    solutionDdl: 'CREATE TABLE hub_customer (customer_hk CHAR(32) PRIMARY KEY, customer_bk VARCHAR, load_ts TIMESTAMP, record_source VARCHAR);\nCREATE TABLE lnk_customer_order (cust_order_hk CHAR(32) PRIMARY KEY, customer_hk CHAR(32), order_hk CHAR(32), load_ts TIMESTAMP, record_source VARCHAR);\nCREATE TABLE sat_customer_details (customer_hk CHAR(32), load_ts TIMESTAMP, hashdiff CHAR(32), name VARCHAR, tier VARCHAR, PRIMARY KEY (customer_hk, load_ts));',
    editorial: 'Data Vault decouples raw auditable integration (write-optimized) from downstream Kimball marts (read-optimized).',
  },
  { num: 11, title: 'Food Delivery Marketplace Order Lifecycle', difficulty: 'Medium', topic: 'Accumulating Snapshot', companies: ['Amazon', 'Walmart'], sourceTag: 'Common Pattern', prompt: 'Model restaurant prep, courier dispatch, delivery SLA breaches, tips, and partial item refunds.', starterDdl: '-- fct_deliveries\n', solutionDdl: 'CREATE TABLE fct_deliveries (delivery_id BIGINT PRIMARY KEY, order_ts TIMESTAMP, prep_done_ts TIMESTAMP, pickup_ts TIMESTAMP, delivered_ts TIMESTAMP, sla_breached BOOLEAN, refund_amt DECIMAL(10,2));', editorial: 'Track prep duration and transit duration separately so ops distinguishes kitchen delays from driver delays.' },
  { num: 12, title: 'Loyalty Points Earn & Burn Fact', difficulty: 'Easy', topic: 'Ledger Fact', companies: ['Walmart', 'NielsenIQ'], sourceTag: 'Common Pattern', prompt: 'Model point accrual, redemption, expiration, and bonus multipliers so balances reconcile exactly.', starterDdl: '-- fct_loyalty_ledger\n', solutionDdl: 'CREATE TABLE fct_loyalty_ledger (event_id BIGINT PRIMARY KEY, member_sk BIGINT, event_type VARCHAR(20), points_delta INT, expires_at DATE, created_ts TIMESTAMP);', editorial: 'Signed points_delta rows guarantee balance = SUM(points_delta) with zero reconciliation drift.' },
  { num: 13, title: 'Employee Org Hierarchy Closure Table', difficulty: 'Hard', topic: 'Hierarchy Modeling', companies: ['Microsoft', 'Google'], sourceTag: 'Common Pattern', prompt: 'Enable instant rollups of headcount and spend across any management subtree regardless of org depth.', starterDdl: '-- dim_org_closure\n', solutionDdl: 'CREATE TABLE dim_org_closure (ancestor_emp_sk BIGINT, descendant_emp_sk BIGINT, depth INT, PRIMARY KEY (ancestor_emp_sk, descendant_emp_sk));', editorial: 'Closure tables trade small write-time storage for O(1)-join subtree aggregations without recursive CTEs.' },
  { num: 14, title: 'IoT Fleet Telemetry Rollup Schema', difficulty: 'Medium', topic: 'Time Series', companies: ['Amazon', 'EPAM'], sourceTag: 'Common Pattern', prompt: 'Balance raw second-level vehicle sensor storage with fast hourly dashboard queries.', starterDdl: '-- fct_telemetry_1m + fct_telemetry_1h\n', solutionDdl: 'CREATE TABLE fct_telemetry_1h (hour_bucket TIMESTAMP, vehicle_sk INT, avg_speed DOUBLE, max_temp DOUBLE, alert_count INT, PRIMARY KEY (hour_bucket, vehicle_sk));', editorial: 'Keep hot raw telemetry briefly in cold object storage and power BI strictly from minute/hour pre-aggregations.' },
  { num: 15, title: 'AdTech Impressions, Clicks & Spend Model', difficulty: 'Hard', topic: 'Attribution', companies: ['Google', 'NielsenIQ'], sourceTag: 'Candidate-Reported', prompt: 'Support real-time CTR, CPC, and deduplicated click fraud accounting across billions of daily impressions.', starterDdl: '-- fct_ad_hourly\n', solutionDdl: 'CREATE TABLE fct_ad_hourly (hour_ts TIMESTAMP, campaign_sk INT, publisher_sk INT, impressions BIGINT, valid_clicks BIGINT, invalid_clicks BIGINT, spend_micros BIGINT);', editorial: 'Store money in integer micros to avoid floating-point rounding drift across billions of tiny ad events.' },
  { num: 16, title: 'Junk Dimension for Order Flags', difficulty: 'Easy', topic: 'Dimensional Hygiene', companies: ['Deloitte', 'Accenture'], sourceTag: 'Common Pattern', prompt: 'Consolidate 6 low-cardinality boolean/status flags into a single conformed junk dimension.', starterDdl: '-- dim_order_flags\n', solutionDdl: 'CREATE TABLE dim_order_flags (flags_sk INT PRIMARY KEY, is_gift BOOLEAN, is_express BOOLEAN, is_first_order BOOLEAN, payment_method VARCHAR(20), channel VARCHAR(20));', editorial: 'Junk dimensions keep wide fact tables narrow and improve columnar scan compression.' },
  { num: 17, title: 'Factless Fact Table for Store Attendance & Promos', difficulty: 'Easy', topic: 'Factless Facts', companies: ['Walmart', 'EY'], sourceTag: 'Common Pattern', prompt: 'Track which products were on promotion at which stores each day even when zero units sold.', starterDdl: '-- fct_promo_coverage\n', solutionDdl: 'CREATE TABLE fct_promo_coverage (date_sk INT, store_sk INT, product_sk INT, promo_sk INT, PRIMARY KEY (date_sk, store_sk, product_sk, promo_sk));', editorial: 'Joining promo coverage LEFT JOIN sales reveals promotional SKUs that generated zero lift.' },
  { num: 18, title: 'Multi-Tenant B2B Analytics Isolation', difficulty: 'Hard', topic: 'SaaS Architecture', companies: ['Microsoft', 'EPAM'], sourceTag: 'Candidate-Reported', prompt: 'Model shared fact tables with tenant_id isolation, clustering, and GDPR right-to-be-forgotten deletion.', starterDdl: '-- fct_tenant_events\n', solutionDdl: 'CREATE TABLE fct_tenant_events (tenant_id VARCHAR NOT NULL, event_date DATE NOT NULL, user_sk BIGINT, event_type VARCHAR(40), payload_json VARCHAR); -- cluster by (tenant_id, event_date)', editorial: 'Clustering by tenant_id enables strict partition pruning and cost-chargeback metering per customer.' },
  { num: 19, title: 'Hotel Booking & Occupancy Periodic Model', difficulty: 'Medium', topic: 'Hospitality Modeling', companies: ['Accenture', 'Deloitte'], sourceTag: 'Common Pattern', prompt: 'Compute nightly occupancy %, ADR, and RevPAR correctly for multi-night reservations crossing month boundaries.', starterDdl: '-- Explode stays to nightly grain\n', solutionDdl: 'CREATE TABLE fct_room_nights (stay_date DATE, property_sk INT, room_type_sk INT, booking_id VARCHAR, nightly_rate DECIMAL(10,2), status VARCHAR(20));', editorial: 'Exploding each stay into one row per occupied night avoids complex overlap math in every BI query.' },
  { num: 20, title: 'Feature Store Offline Point-in-Time Schema', difficulty: 'Hard', topic: 'ML Data Modeling', companies: ['Google', 'Amazon', 'Goldman Sachs'], sourceTag: 'Candidate-Reported', prompt: 'Prevent data leakage when joining historical customer features to fraud labels for model training.', starterDdl: '-- entity_features_pit\n', solutionDdl: 'CREATE TABLE feat_customer_pit (customer_id VARCHAR, feature_ts TIMESTAMP, txn_cnt_24h INT, avg_amt_30d DOUBLE, distinct_merchants_7d INT, PRIMARY KEY (customer_id, feature_ts));', editorial: 'Point-in-time ASOF joins guarantee training sets only see features available prior to the label timestamp.' },
  { num: 21, title: 'Airlines Reservation & Seat Inventory Schema', difficulty: 'Medium', topic: 'Inventory Modeling', companies: ['Expedia', 'Google', 'Amazon'], sourceTag: 'Common Pattern', prompt: 'Model flight legs, multi-stop itineraries, dynamic fare buckets, seat assignments, cancellations, and standby upgrades.', starterDdl: '-- fct_flight_bookings + fct_cabin_inventory\n', solutionDdl: 'CREATE TABLE fct_flight_bookings (booking_id VARCHAR, segment_sk BIGINT, passenger_sk BIGINT, fare_class_sk INT, ticket_amt DECIMAL(10,2), booked_ts TIMESTAMP, status VARCHAR(20));', editorial: 'Separate itinerary header from segment-level rows so connecting flights never double-count total ticket fare.' },
  { num: 22, title: 'Streaming Content Viewing & Completion Fact', difficulty: 'Easy', topic: 'Media Analytics', companies: ['Netflix', 'Hulu', 'Apple'], sourceTag: 'Candidate-Reported', prompt: 'Track play starts, pause/resume heartbeats, watch duration, and >=90% completion rate across titles, episodes, and devices.', starterDdl: '-- fct_stream_sessions\n', solutionDdl: 'CREATE TABLE fct_stream_sessions (session_id VARCHAR PRIMARY KEY, profile_sk BIGINT, title_sk BIGINT, device_sk INT, watch_seconds INT, title_duration_sec INT, completed_90pct BOOLEAN, start_ts TIMESTAMP);', editorial: 'Aggregate raw heartbeat events to session grain while retaining deduplicated title-profile completion flags.' },
  { num: 23, title: 'Supply Chain Warehouse-to-Store Shipment Model', difficulty: 'Medium', topic: 'Logistics Modeling', companies: ['Walmart', 'Amazon', 'DoorDash'], sourceTag: 'Common Pattern', prompt: 'Track PO creation, DC pick/pack, carrier handoff, customs delay, and store receiving variance (shortages/damages).', starterDdl: '-- fct_shipments (accumulating snapshot)\n', solutionDdl: 'CREATE TABLE fct_shipments (shipment_id VARCHAR PRIMARY KEY, origin_dc_sk INT, dest_store_sk INT, sku_sk BIGINT, ordered_qty INT, shipped_qty INT, received_qty INT, dispatched_ts TIMESTAMP, received_ts TIMESTAMP);', editorial: 'Store ordered, shipped, and received quantities on one row to make shrinkage and carrier fill-rate instant.' },
  { num: 24, title: 'Insurance Policy, Endorsement & Claim Reserve Model', difficulty: 'Hard', topic: 'Actuarial Modeling', companies: ['JPMorgan', 'Deloitte', 'EY'], sourceTag: 'Candidate-Reported', prompt: 'Model written vs earned premiums across mid-term policy endorsements, cancellations, and evolving claim reserve snapshots.', starterDdl: '-- fct_policy_transactions + fct_claim_reserves\n', solutionDdl: 'CREATE TABLE fct_policy_earned_daily (earned_date DATE, policy_sk BIGINT, coverage_sk INT, written_premium DECIMAL(12,2), daily_earned_premium DECIMAL(12,4), PRIMARY KEY (earned_date, policy_sk, coverage_sk));', editorial: 'Daily earned-premium slices keep actuarial loss-ratio joins linear and eliminate pro-rata date overlap math in BI.' },
  { num: 25, title: 'Marketplace Escrow, Split Payouts & Fee Ledger', difficulty: 'Hard', topic: 'Marketplace Finance', companies: ['Airbnb', 'Uber', 'Stripe'], sourceTag: 'Candidate-Reported', prompt: 'Model customer payments split across hosts/sellers, platform commissions, local taxes, chargebacks, and delayed payouts.', starterDdl: '-- fct_payout_ledger\n', solutionDdl: 'CREATE TABLE fct_payout_ledger (ledger_id BIGINT PRIMARY KEY, order_id VARCHAR, party_type VARCHAR(16), party_sk BIGINT, entry_kind VARCHAR(24), gross_amt DECIMAL(14,2), fee_amt DECIMAL(14,2), net_amt DECIMAL(14,2), settled_ts TIMESTAMP);', editorial: 'Every order decomposes into zero-sum party legs so platform GMV, take-rate, and payable liabilities reconcile exactly.' },
  { num: 26, title: 'University Course Enrollment & Grading Warehouse', difficulty: 'Easy', topic: 'Education Star Schema', companies: ['Google', 'Accenture'], sourceTag: 'Common Pattern', prompt: 'Model students, terms, courses, sections, instructors, waitlist transitions, drop/withdrawals, and GPA calculations.', starterDdl: '-- fct_enrollments\n', solutionDdl: 'CREATE TABLE fct_enrollments (enrollment_id BIGINT PRIMARY KEY, student_sk BIGINT, section_sk BIGINT, term_sk INT, status VARCHAR(20), credits DECIMAL(3,1), grade_points DECIMAL(3,2), enrolled_ts TIMESTAMP);', editorial: 'Model credits separately from grade_points and exclude withdrawn courses from weighted GPA denominators.' },
  { num: 27, title: 'CI/CD Pipeline Build, Test & Deploy Telemetry Model', difficulty: 'Medium', topic: 'Engineering Analytics', companies: ['GitHub', 'GitLab', 'Datadog'], sourceTag: 'Common Pattern', prompt: 'Track DORA metrics (deployment frequency, lead time for changes, MTTR, change failure rate) across repos, teams, and services.', starterDdl: '-- fct_deployments + fct_incidents\n', solutionDdl: 'CREATE TABLE fct_deployments (deploy_id VARCHAR PRIMARY KEY, service_sk INT, repo_sk INT, env VARCHAR(20), commit_ts TIMESTAMP, deployed_ts TIMESTAMP, lead_time_min INT, caused_incident BOOLEAN);', editorial: 'Link deployments to commit SHAs and incident tickets using a bridge table to accurately compute MTTR and CFR.' },
  { num: 28, title: 'Retail Pricing, Promotions & Price-Elasticity Schema', difficulty: 'Medium', topic: 'Pricing Analytics', companies: ['Walmart', 'NielsenIQ', 'Instacart'], sourceTag: 'Candidate-Reported', prompt: 'Store base price, regional override, markdowns, coupon stacks, and competitor benchmark prices effective on each SKU-day.', starterDdl: '-- fct_sku_price_daily\n', solutionDdl: 'CREATE TABLE fct_sku_price_daily (price_date DATE, store_sk INT, sku_sk BIGINT, base_price DECIMAL(10,2), promo_price DECIMAL(10,2), comp_price DECIMAL(10,2), discount_pct DECIMAL(5,2), PRIMARY KEY (price_date, store_sk, sku_sk));', editorial: 'Snapshotting effective daily prices per store-SKU prevents expensive range joins during elasticity modeling.' },
  { num: 29, title: 'Carbon & ESG Emissions Scope 1/2/3 Reporting Model', difficulty: 'Hard', topic: 'Sustainability Modeling', companies: ['EY', 'Deloitte', 'Microsoft'], sourceTag: 'Common Pattern', prompt: 'Track facility utility usage, vendor supply-chain activities, versioned emission factors, and auditable CO2e rollups.', starterDdl: '-- fct_emissions_activity + dim_emission_factor_scd2\n', solutionDdl: 'CREATE TABLE fct_emissions_activity (activity_id BIGINT PRIMARY KEY, facility_sk INT, scope_num SMALLINT, activity_qty DECIMAL(18,4), uom VARCHAR(16), factor_sk INT, co2e_kg DECIMAL(18,4), period_date DATE);', editorial: 'Version emission factors via SCD2 so restated annual sustainability audits remain fully reproducible.' },
  { num: 30, title: 'Real-Time Energy Grid Smart-Meter Data Model', difficulty: 'Hard', topic: 'Smart Grid Modeling', companies: ['Tesla', 'AWS', 'Google'], sourceTag: 'Candidate-Reported', prompt: 'Model 15-minute residential meter intervals, dynamic time-of-use tariffs, solar net-metering credits, and outage events.', starterDdl: '-- fct_meter_intervals_15m\n', solutionDdl: 'CREATE TABLE fct_meter_intervals_15m (interval_ts TIMESTAMP, meter_sk BIGINT, tariff_sk INT, kwh_consumed DECIMAL(10,4), kwh_exported DECIMAL(10,4), bill_cents INT, is_estimated BOOLEAN, PRIMARY KEY (meter_sk, interval_ts));', editorial: 'Flag estimated vs actual reads and store integer cents per interval to simplify retroactive meter adjustments.' },
];

export const MODELING_PROBLEMS: Problem[] = MODEL_SEEDS.map((s) => ({
  id: `MODEL-${String(s.num).padStart(3, '0')}`,
  track: 'Data Modelling',
  title: s.title,
  difficulty: s.difficulty,
  topic: s.topic,
  companies: s.companies,
  sourceTag: s.sourceTag,
  prompt: s.prompt,
  constraints: [
    `Declare exact grain for ${s.title} (${s.topic}) before defining columns or indexes.`,
    `Separate surrogate and natural keys and apply SCD Type 1/2/3 where attributes mutate over time.`,
    `Address late-arriving data, NULL/unknown member rows (-1), and clustering aligned to ${s.companies[0] ?? 'warehouse'} query patterns.`,
  ],
  examples: [{ input: s.topic, output: 'Star/Snowflake/Vault DDL + grain statement + key strategy.' }],
  hints: [
    'State the exact grain sentence BEFORE defining any column.',
    'Separate surrogate DW keys from operational natural keys.',
    'Specify partitioning and clustering keys matching dominant query filters.',
  ],
  editorial: s.editorial,
  starterCode: s.starterDdl,
  solutionCode: s.solutionDdl,
  rubric: DEFAULT_MODELING_RUBRIC,
  diagramNodes: [
    { id: 'd1', label: 'dim_date', sublabel: 'PK date_sk', kind: 'dim', x: 60, y: 40 },
    { id: 'd2', label: 'dim_entity', sublabel: 'SCD2 · entity_sk', kind: 'dim', x: 60, y: 170 },
    { id: 'f1', label: s.title.split(' ').slice(0, 2).join('_').toLowerCase(), sublabel: 'Atomic Fact', kind: 'fact', x: 290, y: 105 },
    { id: 'd3', label: 'dim_product', sublabel: 'PK product_sk', kind: 'dim', x: 520, y: 40 },
    { id: 'd4', label: 'dim_location', sublabel: 'PK loc_sk', kind: 'dim', x: 520, y: 170 },
  ],
  diagramEdges: [
    { from: 'd1', to: 'f1', label: '1:N' },
    { from: 'd2', to: 'f1', label: '1:N' },
    { from: 'd3', to: 'f1', label: '1:N' },
    { from: 'd4', to: 'f1', label: '1:N' },
  ],
}));
